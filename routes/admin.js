const express     = require('express');
const router      = express.Router();
const bcrypt      = require('bcryptjs');
const { requireAdmin } = require('../middleware/auth');
const { cloudinary, uploadExec, uploadEvent, uploadBulletin, uploadNews, uploadGallery, uploadSite, uploadAck, memoryUpload, uploadBufferToCloudinary } = require('../middleware/upload');

// Turn a Cloudinary/upload error into a short, human-readable reason
function cloudinaryReason(err) {
  const msg = (err && (err.message || err.error?.message)) || '';
  const code = err && (err.http_code || err.error?.http_code);
  if (/missing permissions|forbidden|actions=|create/i.test(msg) || code === 403)
    return 'the Cloudinary API key is not allowed to upload images (it is missing the "create" permission) — use the account\'s master API key or grant upload permission to this key in the Cloudinary console';
  if (/Invalid Signature|api_key|api_secret|cloud_name|Must supply|401|disabled account|Unknown API|invalid/i.test(msg) || code === 401)
    return 'the image service rejected the credentials (check Cloudinary keys on the server)';
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|getaddrinfo|network|socket hang up|timeout/i.test(msg))
    return 'the server could not reach the image service (network issue) — please try again';
  return msg || 'unknown upload error';
}

const User        = require('../models/User');
const Executive   = require('../models/Executive');
const Event       = require('../models/Event');
const Bulletin    = require('../models/Bulletin');
const News        = require('../models/News');
const Institution = require('../models/Institution');
const Settings    = require('../models/Settings');
const Collaborator = require('../models/Collaborator');
const Gallery     = require('../models/Gallery');
const Folder      = require('../models/Folder');

// Protect all admin routes
router.use(requireAdmin);

// Sidebar counts — available to every admin view as navCounts
router.use(async (req, res, next) => {
  try {
    const [events, news, bulletins, executives, gallery, schools, acknowledgement, users] = await Promise.all([
      Event.countDocuments(), News.countDocuments(), Bulletin.countDocuments(), Executive.countDocuments(),
      Gallery.countDocuments(), Institution.countDocuments(), Collaborator.countDocuments(), User.countDocuments()
    ]);
    res.locals.navCounts = { events, news, bulletins, executives, gallery, schools, acknowledgement, users };
  } catch (err) {
    console.error(err);
    res.locals.navCounts = {};
  }
  next();
});

// Helper — always get settings
async function getSettings() {
  let s = await Settings.findOne();
  if (!s) s = await Settings.create({});
  return s;
}

// Folder helpers — shared by every section that supports folders
const SECTIONS = {
  events:          { model: Event,        path: '/admin/events' },
  news:            { model: News,         path: '/admin/news' },
  bulletins:       { model: Bulletin,     path: '/admin/bulletin' },
  gallery:         { model: Gallery,      path: '/admin/gallery' },
  schools:         { model: Institution,  path: '/admin/institutions' },
  acknowledgement: { model: Collaborator, path: '/admin/acknowledgement' },
};

const CATS = [
  ['coordinator', 'Regional Coordinator'],
  ['rec', 'REC'],
  ['school-president', 'School Presidents'],
  ['standing-committee', 'Standing Committees'],
  ['past-coordinator', 'Past Regional Coordinators']
];

const unfiledFilter = () => ({ folder: { $in: ['', null] } });

// Folder _id (as string) if it belongs to this section, otherwise ''
async function folderIdOrEmpty(section, id) {
  if (typeof id !== 'string' || !id) return '';
  try {
    const f = await Folder.findOne({ _id: id, section }).select('_id').lean();
    return f ? String(f._id) : '';
  } catch { return ''; }
}

function backTo(section, folderParam) {
  return SECTIONS[section].path + (folderParam ? '?folder=' + encodeURIComponent(folderParam) : '');
}

function folderSectionPath(section) {
  if (section === 'executives') return '/admin/executives';
  return SECTIONS[section] ? SECTIONS[section].path : '/admin';
}

// Only redirect back into the admin area
function returnOr(returnTo, fallback) {
  return typeof returnTo === 'string' && returnTo.startsWith('/admin') ? returnTo : fallback;
}

// Folder list, current folder and item filter for a section's list page
async function folderContext(section, req) {
  const model = SECTIONS[section].model;
  const [folderDocs, unfiledCount, schoolsList, eventsList] = await Promise.all([
    Folder.find({ section }).sort({ order: 1, name: 1 }).lean(),
    model.countDocuments(unfiledFilter()),
    Institution.find().sort({ order: 1 }).select('acronym name').lean(),
    Event.find().sort({ date: -1 }).select('title date').lean()
  ]);
  const counts = await Promise.all(folderDocs.map(f => model.countDocuments({ folder: String(f._id) })));
  const folders = folderDocs.map((f, i) => ({ ...f, _id: String(f._id), count: counts[i] }));

  const raw = typeof req.query.folder === 'string' ? req.query.folder : '';
  let currentFolder = null;
  if (raw === 'unfiled') currentFolder = { _id: 'unfiled', name: 'Unfiled' };
  else if (raw) currentFolder = folders.find(f => f._id === raw) || null;

  let itemFilter;
  if (currentFolder && currentFolder._id !== 'unfiled') itemFilter = { folder: currentFolder._id };
  else if (currentFolder) itemFilter = unfiledFilter();
  else itemFilter = folders.length === 0 ? {} : unfiledFilter();

  return {
    folders, unfiledCount, currentFolder, itemFilter,
    folderParam: currentFolder ? currentFolder._id : '',
    schoolsList, eventsList
  };
}

// Locals every folder-aware list page receives
function folderLocals(fc, section) {
  return {
    folders: fc.folders, unfiledCount: fc.unfiledCount, currentFolder: fc.currentFolder,
    folderParam: fc.folderParam, folderSection: section,
    sectionTotal: fc.unfiledCount + fc.folders.reduce((n, f) => n + (f.count || 0), 0),
    schoolsList: fc.schoolsList, eventsList: fc.eventsList
  };
}

// Where to go after saving an executive
function execRedirect(category, tenure) {
  if (!CATS.some(([k]) => k === category)) return '/admin/executives';
  if (category === 'past-coordinator') return '/admin/executives?cat=past-coordinator';
  return `/admin/executives?cat=${encodeURIComponent(category)}&year=${encodeURIComponent(tenure || 'none')}`;
}

// Helper — folder cards for the Library and dashboard
async function buildFolders() {
  const specs = [
    { key: 'events', label: 'Events', href: '/admin/events', icon: 'calendar', model: Event, img: 'image', blurb: 'Webinars, conventions and campaigns' },
    { key: 'news', label: 'News', href: '/admin/news', icon: 'news', model: News, img: 'image', blurb: 'Posts on the News page' },
    { key: 'bulletins', label: 'Bulletins', href: '/admin/bulletin', icon: 'book', model: Bulletin, img: 'coverImage', blurb: 'The Pulse magazine issues' },
    { key: 'executives', label: 'Executives', href: '/admin/executives', icon: 'crown', model: Executive, img: 'photo', blurb: 'Coordinators, REC and presidents' },
    { key: 'gallery', label: 'Gallery', href: '/admin/gallery', icon: 'image', model: Gallery, img: 'url', blurb: 'Photos from events and campus' },
    { key: 'schools', label: 'Member Schools', href: '/admin/institutions', icon: 'school', model: Institution, img: null, blurb: 'Member associations and their quotas' },
    { key: 'acknowledgement', label: 'Acknowledgement', href: '/admin/acknowledgement', icon: 'heart', model: Collaborator, img: 'photo', blurb: 'People who built and support the site' }
  ];
  return Promise.all(specs.map(async s => {
    const [count, latest, newest] = await Promise.all([
      s.model.countDocuments(),
      s.model.findOne().sort({ updatedAt: -1 }).select('updatedAt').lean(),
      s.img ? s.model.find().sort({ createdAt: -1 }).limit(6).select(s.img).lean() : Promise.resolve([])
    ]);
    const thumbs = newest
      .map(d => d[s.img])
      .filter(v => typeof v === 'string' && v !== '')
      .slice(0, 3);
    return {
      key: s.key,
      label: s.label,
      href: s.href,
      icon: s.icon,
      count,
      thumbs,
      updatedAt: latest ? latest.updatedAt : null,
      blurb: s.blurb
    };
  }));
}

// Helper — "needs attention" items for the dashboard
async function buildAttention() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const missing = field => ({ $or: [{ [field]: { $in: [null, ''] } }, { [field]: { $exists: false } }] });

  const [upcoming, execNoPhoto, bulletinCount, featuredCount, bulletinNoCover, newsNoImage] = await Promise.all([
    Event.find({ status: 'upcoming' }).select('date').lean(),
    Executive.countDocuments(missing('photo')),
    Bulletin.countDocuments(),
    Bulletin.countDocuments({ featured: true }),
    Bulletin.countDocuments(missing('coverImage')),
    News.countDocuments(missing('image'))
  ]);

  const items = [];
  const overdue = upcoming.filter(ev => new Date(ev.date) < today).length;
  if (overdue > 0) {
    items.push({
      key: 'events', icon: 'calendar',
      title: overdue === 1 ? '1 event has already happened' : overdue + ' events have already happened',
      sub: 'Still marked "upcoming" on the website',
      cta: 'Mark as past', href: '/admin/events', action: '/admin/events/refresh-status'
    });
  }
  if (execNoPhoto > 0) {
    items.push({
      key: 'executives', icon: 'camera',
      title: execNoPhoto + ' executive' + (execNoPhoto === 1 ? ' has' : 's have') + ' no photo',
      sub: 'They show a letter instead of a face',
      cta: 'Add photos', href: '/admin/executives', action: null
    });
  }
  if (bulletinCount > 0 && featuredCount === 0) {
    items.push({
      key: 'bulletins', icon: 'book',
      title: 'No featured bulletin',
      sub: 'The homepage bulletin box is empty',
      cta: 'Choose one', href: '/admin/bulletin', action: null
    });
  }
  if (bulletinNoCover > 0) {
    items.push({
      key: 'bulletins', icon: 'image',
      title: bulletinNoCover + ' bulletin' + (bulletinNoCover === 1 ? ' has' : 's have') + ' no cover',
      sub: 'A plain placeholder shows instead',
      cta: 'Add covers', href: '/admin/bulletin', action: null
    });
  }
  if (newsNoImage > 0) {
    items.push({
      key: 'news', icon: 'image',
      title: newsNoImage + ' news post' + (newsNoImage === 1 ? ' has' : 's have') + ' no image',
      sub: 'Posts look better with a picture',
      cta: 'Add images', href: '/admin/news', action: null
    });
  }
  return items;
}

// Helper — newest 6 uploads across content types
async function buildRecent() {
  const [evs, ns, bs, gs, xs] = await Promise.all([
    Event.find().sort({ createdAt: -1 }).limit(6).select('title image createdAt').lean(),
    News.find().sort({ createdAt: -1 }).limit(6).select('title image createdAt').lean(),
    Bulletin.find().sort({ createdAt: -1 }).limit(6).select('title coverImage createdAt').lean(),
    Gallery.find().sort({ createdAt: -1 }).limit(6).select('url caption createdAt').lean(),
    Executive.find().sort({ createdAt: -1 }).limit(6).select('name position photo createdAt').lean()
  ]);
  const items = [
    ...evs.map(ev => ({ key: 'events', label: 'Events', title: ev.title, image: ev.image, when: ev.createdAt, href: '/admin/events' })),
    ...ns.map(n => ({ key: 'news', label: 'News', title: n.title, image: n.image, when: n.createdAt, href: '/admin/news' })),
    ...bs.map(b => ({ key: 'bulletins', label: 'Bulletins', title: b.title, image: b.coverImage, when: b.createdAt, href: '/admin/bulletin' })),
    ...gs.map(g => ({ key: 'gallery', label: 'Gallery', title: g.caption || 'New photo', image: g.url, when: g.createdAt, href: '/admin/gallery' })),
    ...xs.map(x => ({ key: 'executives', label: 'Executives', title: x.name + ' — ' + x.position, image: x.photo, when: x.createdAt, href: '/admin/executives' }))
  ];
  return items.sort((a, b) => new Date(b.when) - new Date(a.when)).slice(0, 6);
}

// Helper — delete a file from Cloudinary by its URL
async function deleteCloudinaryFile(url, resourceType = 'image') {
  if (!url || url.startsWith('/')) return; // skip empty or local paths
  try {
    // Extract public_id from Cloudinary URL
    // URL format: https://res.cloudinary.com/cloud/image/upload/v123/nimsa-se/folder/filename.ext
    const parts = url.split('/');
    const uploadIdx = parts.indexOf('upload');
    if (uploadIdx === -1) return;
    // public_id is everything after upload/v{version}/
    const publicIdWithExt = parts.slice(uploadIdx + 2).join('/');
    const publicId = publicIdWithExt.replace(/\.[^/.]+$/, ''); // remove extension
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    console.error('Cloudinary delete error:', err.message);
  }
}

/* ════════════════════════════════
   DASHBOARD
════════════════════════════════ */
router.get('/', async (req, res) => {
  await Event.syncStatus().catch(() => {});
  try {
    const [settings, userCount, execCount, eventCount, bulletinCount, newsCount, galleryCount, upcomingCount, nextEv, recentUsers, folders, attention, recent, upcomingList] = await Promise.all([
      getSettings(),
      User.countDocuments(),
      Executive.countDocuments(),
      Event.countDocuments(),
      Bulletin.countDocuments(),
      News.countDocuments(),
      Gallery.countDocuments(),
      Event.countDocuments({ status: 'upcoming' }),
      Event.findOne({ status: 'upcoming' }).sort({ date: 1 }).select('title date').lean(),
      User.find().sort({ createdAt: -1 }).limit(5),
      buildFolders(),
      buildAttention(),
      buildRecent(),
      Event.find({ status: 'upcoming' }).sort({ date: 1 }).limit(3).select('title date time location').lean()
    ]);
    res.render('admin/dashboard', {
      title: 'Admin Dashboard — NiMSA SE',
      stats: {
        users: userCount, executives: execCount, events: eventCount, bulletins: bulletinCount, news: newsCount,
        gallery: galleryCount, upcoming: upcomingCount,
        nextEvent: nextEv ? { title: nextEv.title, date: nextEv.date } : null
      },
      recentUsers,
      settings,
      folders,
      attention,
      recent,
      upcomingList
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to load dashboard.');
    res.redirect('/');
  }
});

/* ════════════════════════════════
   FOLDERS — create, rename, delete, move
════════════════════════════════ */
// Resolve a "link to" choice (school or event) into cached fields; unknown picks are dropped
async function resolveLink(kind, ref) {
  const none = { linkKind: '', linkRef: '', linkLabel: '' };
  if (typeof ref !== 'string' || !ref) return none;
  try {
    if (kind === 'school') {
      const inst = await Institution.findById(ref).select('acronym name').lean();
      if (inst) return { linkKind: 'school', linkRef: String(inst._id), linkLabel: inst.acronym || inst.name };
    }
    if (kind === 'event') {
      const ev = await Event.findById(ref).select('title').lean();
      if (ev) return { linkKind: 'event', linkRef: String(ev._id), linkLabel: ev.title };
    }
  } catch { /* malformed id */ }
  return none;
}

router.post('/folders', async (req, res) => {
  const { section, name, linkKind, linkRef, returnTo } = req.body;
  const back = returnOr(returnTo, folderSectionPath(section));
  if (!(section === 'executives' || SECTIONS[section])) {
    req.flash('error', 'Unknown section.');
    return res.redirect(back);
  }
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) {
    req.flash('error', 'Folder needs a name.');
    return res.redirect(back);
  }
  try {
    const parent = section === 'executives' ? String(req.body.parent || '').trim() : '';
    const link = await resolveLink(linkKind, linkRef);
    const order = await Folder.countDocuments({ section, parent });
    await Folder.create({ section, parent, name: cleanName, ...link, order });
    req.flash('success', `Folder "${cleanName}" created.`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Could not create folder.');
  }
  res.redirect(back);
});

router.post('/folders/:id/edit', async (req, res) => {
  const cleanName = String(req.body.name || '').trim().slice(0, 60);
  try {
    const f = await Folder.findById(req.params.id);
    if (!f) {
      req.flash('error', 'Folder not found.');
      return res.redirect(returnOr(req.body.returnTo, '/admin'));
    }
    const back = returnOr(req.body.returnTo, folderSectionPath(f.section));
    if (!cleanName) {
      req.flash('error', 'Folder needs a name.');
      return res.redirect(back);
    }
    const link = await resolveLink(req.body.linkKind, req.body.linkRef);
    // Year folders for executives are named by their tenure, so keep the people in step
    if (f.section === 'executives' && cleanName !== f.name) {
      await Executive.updateMany({ category: f.parent, tenure: f.name }, { tenure: cleanName });
    }
    f.name = cleanName;
    f.linkKind = link.linkKind;
    f.linkRef = link.linkRef;
    f.linkLabel = link.linkLabel;
    await f.save();
    req.flash('success', 'Folder renamed.');
    return res.redirect(back);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Could not update folder.');
    res.redirect(returnOr(req.body.returnTo, '/admin'));
  }
});

router.post('/folders/:id/delete', async (req, res) => {
  try {
    const f = await Folder.findById(req.params.id);
    if (!f) {
      req.flash('error', 'Folder not found.');
      return res.redirect(returnOr(req.body.returnTo, '/admin'));
    }
    const back = returnOr(req.body.returnTo, folderSectionPath(f.section));
    if (f.section === 'executives') {
      if (await Executive.exists({ category: f.parent, tenure: f.name })) {
        req.flash('error', 'Move or delete the people in this year first.');
        return res.redirect(back);
      }
      await f.deleteOne();
      req.flash('success', 'Folder deleted.');
    } else if (SECTIONS[f.section]) {
      await SECTIONS[f.section].model.updateMany({ folder: String(f._id) }, { folder: '' });
      await f.deleteOne();
      req.flash('success', 'Folder deleted. Its items moved to Unfiled.');
    }
    res.redirect(back);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Delete failed.');
    res.redirect(returnOr(req.body.returnTo, '/admin'));
  }
});

// Move selected items into a folder (folder '' = Unfiled)
router.post('/move', async (req, res) => {
  const { section, folder } = req.body;
  const target = SECTIONS[section];
  const back = returnOr(req.body.returnTo, target ? target.path : '/admin');
  if (!target) {
    req.flash('error', 'Unknown section.');
    return res.redirect(back);
  }
  const raw = Array.isArray(req.body.ids) ? req.body.ids.join(',') : String(req.body.ids || '');
  const ids = raw.split(',').map(s => s.trim()).filter(s => /^[a-f\d]{24}$/i.test(s));
  if (!ids.length) {
    req.flash('error', 'Nothing selected to move.');
    return res.redirect(back);
  }
  try {
    let folderId = '';
    if (folder) {
      folderId = await folderIdOrEmpty(section, folder);
      if (!folderId) {
        req.flash('error', 'That folder no longer exists.');
        return res.redirect(back);
      }
    }
    await target.model.updateMany({ _id: { $in: ids } }, { folder: folderId });
    req.flash('success', 'Moved.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Move failed.');
  }
  res.redirect(back);
});

// Search across every section for the top search bar (JSON)
router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 2) return res.json([]);
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const where = (base, folder) => base + (folder ? '?folder=' + folder + '&' : '?') + 'q=';
  const specs = [
    { key: 'events', label: 'Event', icon: 'calendar', model: Event, fields: ['title', 'location'], title: d => d.title, href: d => where('/admin/events', d.folder) },
    { key: 'news', label: 'News', icon: 'news', model: News, fields: ['title'], title: d => d.title, href: d => where('/admin/news', d.folder) },
    { key: 'bulletins', label: 'Bulletin', icon: 'book', model: Bulletin, fields: ['title'], title: d => d.title, href: d => where('/admin/bulletin', d.folder) },
    { key: 'executives', label: 'Executive', icon: 'crown', model: Executive, fields: ['name', 'position', 'school'], title: d => d.name + ' · ' + d.position,
      href: d => '/admin/executives?cat=' + d.category + (d.category === 'past-coordinator' ? '' : '&year=' + encodeURIComponent(d.tenure || 'none')) + '&q=' },
    { key: 'gallery', label: 'Photo', icon: 'image', model: Gallery, fields: ['caption', 'category'], title: d => d.caption || d.category || 'Photo', href: d => where('/admin/gallery', d.folder) },
    { key: 'schools', label: 'School', icon: 'school', model: Institution, fields: ['name', 'acronym'], title: d => d.acronym + ' · ' + d.name, href: d => where('/admin/institutions', d.folder) },
    { key: 'acknowledgement', label: 'Person', icon: 'heart', model: Collaborator, fields: ['name', 'role'], title: d => d.name, href: () => '/admin/acknowledgement?q=' },
    { key: 'users', label: 'User', icon: 'users', model: User, fields: ['name', 'email'], title: d => d.name, href: () => '/admin/users?q=' }
  ];
  try {
    const groups = await Promise.all(specs.map(sp =>
      sp.model.find({ $or: sp.fields.map(f => ({ [f]: rx })) }).limit(4).lean()
        .then(docs => docs.map(d => {
          const t = sp.title(d);
          const term = sp.key === 'executives' ? d.name : (sp.key === 'schools' ? d.name : t);
          return { label: t, kind: sp.label, key: sp.key, icon: sp.icon, href: sp.href(d) + encodeURIComponent(term) };
        }))
        .catch(() => [])
    ));
    res.json(groups.flat().slice(0, 12));
  } catch (err) {
    console.error(err);
    res.json([]);
  }
});

router.get('/library', async (req, res) => {
  try {
    const [settings, folders] = await Promise.all([getSettings(), buildFolders()]);
    res.render('admin/library', { title: 'Library — Admin', folders, settings });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to load the library.');
    res.redirect('/admin');
  }
});

/* ════════════════════════════════
   EXECUTIVES
════════════════════════════════ */
// REORDER executives — accepts array of {id, order}
router.post('/executives/reorder', async (req, res) => {
  try {
    const { items } = req.body; // [{id, order}, ...]
    if (!Array.isArray(items)) return res.status(400).json({ error: 'Invalid data' });
    await Promise.all(items.map(item =>
      Executive.findByIdAndUpdate(item.id, { order: item.order })
    ));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Reorder failed' });
  }
});

router.get('/executives', async (req, res) => {
  try {
    const categories = CATS.map(([key, label]) => ({ key, label }));
    const currentCat = CATS.some(([k]) => k === req.query.cat) ? req.query.cat : null;
    const currentCatLabel = currentCat ? CATS.find(([k]) => k === currentCat)[1] : null;
    const currentYear = typeof req.query.year === 'string' && req.query.year !== '' ? req.query.year : null;

    // Year folders: distinct tenures in this category, plus any empty year folders
    let years = [];
    if (currentCat && currentCat !== 'past-coordinator') {
      const [catExecs, catFolders] = await Promise.all([
        Executive.find({ category: currentCat }).select('tenure').lean(),
        Folder.find({ section: 'executives', parent: currentCat }).lean()
      ]);
      const byName = new Map();
      catFolders.forEach(f => byName.set(f.name, { name: f.name, count: 0, folderId: String(f._id) }));
      let noYear = 0;
      catExecs.forEach(e => {
        const t = e.tenure || '';
        if (!t.trim()) { noYear++; return; }
        if (!byName.has(t)) byName.set(t, { name: t, count: 0, folderId: '' });
        byName.get(t).count++;
      });
      years = [...byName.values()].sort((a, b) => b.name.localeCompare(a.name));
      if (noYear) years.push({ name: '', label: 'No year set', count: noYear, folderId: '' });
    }

    let execQuery = null;
    if (!currentCat) execQuery = Executive.find().sort({ order: 1, createdAt: 1 });
    else if (currentCat === 'past-coordinator') execQuery = Executive.find({ category: currentCat }).sort({ tenure: -1, order: 1 });
    else if (currentYear) execQuery = Executive.find({
      category: currentCat,
      tenure: currentYear === 'none' ? { $in: ['', null] } : currentYear
    }).sort({ order: 1, createdAt: 1 });

    const [settings, executives, institutions] = await Promise.all([
      getSettings(),
      execQuery || Promise.resolve([]),
      Institution.find().sort({ order: 1 })
    ]);
    res.render('admin/executives', {
      title: 'Manage Executives — Admin', executives, institutions, settings,
      categories, currentCat, currentCatLabel, years, currentYear
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to load executives.');
    res.redirect('/admin');
  }
});

router.post('/executives', uploadExec.single('photoFile'), async (req, res) => {
  try {
    const { name, position, category, school, bio, whatsapp, email, tenure } = req.body;
    const count = await Executive.countDocuments();
    const photo = req.file ? req.file.path : (req.body.photo || '');
    await Executive.create({ name, position, category, school, bio, photo, whatsapp, email, tenure, order: count + 1 });
    req.flash('success', `${name} added successfully.`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to add executive.');
  }
  res.redirect(execRedirect(req.body.category, req.body.tenure));
});

router.get('/executives/:id/edit', async (req, res) => {
  try {
    const [settings, exec, institutions] = await Promise.all([
      getSettings(),
      Executive.findById(req.params.id),
      Institution.find().sort({ order: 1 })
    ]);
    if (!exec) { req.flash('error', 'Executive not found.'); return res.redirect('/admin/executives'); }
    res.render('admin/exec-edit', { title: 'Edit Executive — Admin', exec, institutions, settings });
  } catch { req.flash('error', 'Not found.'); res.redirect('/admin/executives'); }
});

router.post('/executives/:id/edit', uploadExec.single('photoFile'), async (req, res) => {
  try {
    const exec = await Executive.findById(req.params.id);
    if (!exec) { req.flash('error', 'Not found.'); return res.redirect('/admin/executives'); }
    let photo = exec.photo;
    if (req.file) {
      await deleteCloudinaryFile(exec.photo);
      photo = req.file.path;
    } else if (typeof req.body.photo === 'string' && req.body.photo.trim() && req.body.photo.trim() !== exec.photo) {
      photo = req.body.photo.trim();
    }
    const { name, position, category, school, bio, whatsapp, email, tenure } = req.body;
    await Executive.findByIdAndUpdate(req.params.id, { name, position, category, school, bio, whatsapp, email, tenure, photo });
    req.flash('success', 'Executive updated.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Update failed.');
  }
  res.redirect(execRedirect(req.body.category, req.body.tenure));
});

router.post('/executives/:id/delete', async (req, res) => {
  try {
    const exec = await Executive.findById(req.params.id);
    if (exec) {
      await deleteCloudinaryFile(exec.photo);
      await exec.deleteOne();
    }
    req.flash('success', 'Executive removed.');
  } catch { req.flash('error', 'Delete failed.'); }
  const returnTo = typeof req.body.returnTo === 'string' ? req.body.returnTo : '';
  res.redirect(returnTo.startsWith('/admin/executives') ? returnTo : '/admin/executives');
});

/* ════════════════════════════════
   EVENTS
════════════════════════════════ */
router.get('/events', async (req, res) => {
  await Event.syncStatus().catch(() => {});
  const fc = await folderContext('events', req);
  const [settings, events] = await Promise.all([getSettings(), Event.find(fc.itemFilter).sort({ date: -1 })]);
  res.render('admin/events', { title: 'Manage Events — Admin', events, settings, ...folderLocals(fc, 'events') });
});

router.post('/events', uploadEvent.single('imageFile'), async (req, res) => {
  const folder = await folderIdOrEmpty('events', req.body.folder);
  try {
    const { title, date, time, type, location, description, registrationLink } = req.body;
    const status = new Date(date) >= new Date() ? 'upcoming' : 'past';
    const image = req.file ? req.file.path : (req.body.image || '');
    await Event.create({ title, date, time, type, location, description, image, registrationLink, status, folder });
    req.flash('success', 'Event added.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to add event.');
  }
  res.redirect(backTo('events', folder));
});

router.post('/events/:id/edit', uploadEvent.single('imageFile'), async (req, res) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) { req.flash('error', 'Event not found.'); return res.redirect('/admin/events'); }
    const { title, date, time, type, location, description, registrationLink } = req.body;
    const status = new Date(date) >= new Date() ? 'upcoming' : 'past';
    let image = ev.image;
    if (req.file) {
      await deleteCloudinaryFile(ev.image);
      image = req.file.path;
    } else if (typeof req.body.image === 'string' && req.body.image.trim() !== '' && req.body.image !== ev.image) {
      image = req.body.image;
    }
    const folderUpdate = req.body.folder !== undefined ? { folder: await folderIdOrEmpty('events', req.body.folder) } : {};
    await Event.findByIdAndUpdate(ev._id, { title, date, time, type, location, description, registrationLink, image, status, ...folderUpdate });
    req.flash('success', 'Event updated.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Update failed.');
  }
  res.redirect(backTo('events', req.body.returnFolder || ''));
});

// Mark past/upcoming events according to their date (no :id, so no clash)
router.post('/events/refresh-status', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const events = await Event.find().select('date status').lean();
    const toPast = [];
    const toUpcoming = [];
    for (const ev of events) {
      const isPastDate = new Date(ev.date) < today;
      if (ev.status === 'upcoming' && isPastDate) toPast.push(ev._id);
      else if (ev.status === 'past' && !isPastDate) toUpcoming.push(ev._id);
    }
    if (toPast.length) await Event.updateMany({ _id: { $in: toPast } }, { status: 'past' });
    if (toUpcoming.length) await Event.updateMany({ _id: { $in: toUpcoming } }, { status: 'upcoming' });

    const parts = [];
    if (toPast.length) parts.push(toPast.length + (toPast.length === 1 ? ' event' : ' events') + ' marked as past');
    if (toUpcoming.length) parts.push(toUpcoming.length + (toUpcoming.length === 1 ? ' event' : ' events') + ' marked as upcoming');
    req.flash('success', parts.length ? parts.join(', ') + '.' : 'All event dates are up to date.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Could not update events.');
  }
  res.redirect(req.get('Referer') || '/admin');
});

router.post('/events/:id/delete', async (req, res) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (ev) {
      await deleteCloudinaryFile(ev.image);
      await ev.deleteOne();
    }
    req.flash('success', 'Event deleted.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('events', req.body.returnFolder || ''));
});

/* ════════════════════════════════
   BULLETINS
════════════════════════════════ */
router.get('/bulletin', async (req, res) => {
  const fc = await folderContext('bulletins', req);
  const [settings, bulletins] = await Promise.all([getSettings(), Bulletin.find(fc.itemFilter).sort({ createdAt: -1 })]);
  res.render('admin/bulletin', { title: 'Manage Bulletins — Admin', bulletins, settings, ...folderLocals(fc, 'bulletins') });
});

router.post('/bulletin', uploadBulletin.fields([
  { name: 'coverImageFile', maxCount: 1 },
  { name: 'pdfFile', maxCount: 1 }
]), async (req, res) => {
  const folder = await folderIdOrEmpty('bulletins', req.body.folder);
  try {
    const { title, month, year, issue, summary, featured } = req.body;
    if (featured === 'on') await Bulletin.updateMany({}, { featured: false });
    const coverImage = req.files?.coverImageFile?.[0]?.path || req.body.coverImage || '';
    const pdfUrl     = req.files?.pdfFile?.[0]?.path     || req.body.pdfUrl     || '#';
    await Bulletin.create({ title, month, year, issue, coverImage, pdfUrl, summary, featured: featured === 'on', folder });
    req.flash('success', 'Bulletin uploaded.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to add bulletin.');
  }
  res.redirect(backTo('bulletins', folder));
});

router.post('/bulletin/:id/edit', uploadBulletin.fields([
  { name: 'coverImageFile', maxCount: 1 },
  { name: 'pdfFile', maxCount: 1 }
]), async (req, res) => {
  try {
    const b = await Bulletin.findById(req.params.id);
    if (!b) { req.flash('error', 'Bulletin not found.'); return res.redirect('/admin/bulletin'); }
    const { title, month, year, issue, summary, featured } = req.body;
    const isFeatured = featured === 'on';
    if (isFeatured) await Bulletin.updateMany({ _id: { $ne: b._id } }, { featured: false });

    let coverImage = b.coverImage;
    const newCover = req.files?.coverImageFile?.[0];
    if (newCover) {
      await deleteCloudinaryFile(b.coverImage);
      coverImage = newCover.path;
    } else if (typeof req.body.coverImage === 'string' && req.body.coverImage.trim() !== '' && req.body.coverImage !== b.coverImage) {
      coverImage = req.body.coverImage;
    }

    let pdfUrl = b.pdfUrl;
    const newPdf = req.files?.pdfFile?.[0];
    if (newPdf) {
      await deleteCloudinaryFile(b.pdfUrl, 'raw');
      pdfUrl = newPdf.path;
    } else if (typeof req.body.pdfUrl === 'string' && req.body.pdfUrl.trim() !== '' && req.body.pdfUrl !== b.pdfUrl) {
      pdfUrl = req.body.pdfUrl;
    }

    const folderUpdate = req.body.folder !== undefined ? { folder: await folderIdOrEmpty('bulletins', req.body.folder) } : {};
    await Bulletin.findByIdAndUpdate(b._id, { title, month, year, issue, summary, coverImage, pdfUrl, featured: isFeatured, ...folderUpdate });
    req.flash('success', 'Bulletin updated.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Update failed.');
  }
  res.redirect(backTo('bulletins', req.body.returnFolder || ''));
});

router.post('/bulletin/:id/feature', async (req, res) => {
  try {
    await Bulletin.updateMany({}, { featured: false });
    await Bulletin.findByIdAndUpdate(req.params.id, { featured: true });
    req.flash('success', 'Bulletin set as featured.');
  } catch { req.flash('error', 'Failed.'); }
  res.redirect('/admin/bulletin');
});

router.post('/bulletin/:id/delete', async (req, res) => {
  try {
    const b = await Bulletin.findById(req.params.id);
    if (b) {
      await deleteCloudinaryFile(b.coverImage);
      await deleteCloudinaryFile(b.pdfUrl, 'raw');
      await b.deleteOne();
    }
    req.flash('success', 'Bulletin deleted.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('bulletins', req.body.returnFolder || ''));
});

/* ════════════════════════════════
   NEWS
════════════════════════════════ */
router.get('/news', async (req, res) => {
  const fc = await folderContext('news', req);
  const [settings, news] = await Promise.all([getSettings(), News.find(fc.itemFilter).sort({ createdAt: -1 })]);
  res.render('admin/news', { title: 'Manage News — Admin', news, settings, ...folderLocals(fc, 'news') });
});

router.post('/news', uploadNews.single('imageFile'), async (req, res) => {
  const folder = await folderIdOrEmpty('news', req.body.folder);
  try {
    const { title, category, date, excerpt, content, featured } = req.body;
    if (featured === 'on') await News.updateMany({}, { featured: false });
    const image = req.file ? req.file.path : (req.body.image || '');
    await News.create({ title, category, date, excerpt, content, image, featured: featured === 'on', folder });
    req.flash('success', 'News post published.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to publish post.');
  }
  res.redirect(backTo('news', folder));
});

router.post('/news/:id/edit', uploadNews.single('imageFile'), async (req, res) => {
  try {
    const n = await News.findById(req.params.id);
    if (!n) { req.flash('error', 'Post not found.'); return res.redirect('/admin/news'); }
    const { title, category, date, excerpt, content, featured } = req.body;
    const isFeatured = featured === 'on';
    if (isFeatured) await News.updateMany({ _id: { $ne: n._id } }, { featured: false });

    let image = n.image;
    if (req.file) {
      await deleteCloudinaryFile(n.image);
      image = req.file.path;
    } else if (typeof req.body.image === 'string' && req.body.image.trim() !== '' && req.body.image !== n.image) {
      image = req.body.image;
    }

    const folderUpdate = req.body.folder !== undefined ? { folder: await folderIdOrEmpty('news', req.body.folder) } : {};
    await News.findByIdAndUpdate(n._id, { title, category, date, excerpt, content, image, featured: isFeatured, ...folderUpdate });
    req.flash('success', 'Post updated.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Update failed.');
  }
  res.redirect(backTo('news', req.body.returnFolder || ''));
});

router.post('/news/:id/feature', async (req, res) => {
  try {
    await News.updateMany({}, { featured: false });
    await News.findByIdAndUpdate(req.params.id, { featured: true });
    req.flash('success', 'Post set as featured.');
  } catch { req.flash('error', 'Failed.'); }
  res.redirect('/admin/news');
});

router.post('/news/:id/delete', async (req, res) => {
  try {
    const n = await News.findById(req.params.id);
    if (n) {
      await deleteCloudinaryFile(n.image);
      await n.deleteOne();
    }
    req.flash('success', 'Post deleted.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('news', req.body.returnFolder || ''));
});

/* ════════════════════════════════
   GALLERY
════════════════════════════════ */
router.get('/gallery', async (req, res) => {
  const fc = await folderContext('gallery', req);
  const [settings, photos] = await Promise.all([
    getSettings(),
    require('../models/Gallery').find(fc.itemFilter).sort({ createdAt: -1 })
  ]);
  res.render('admin/gallery', { title: 'Manage Gallery — Admin', photos, settings, ...folderLocals(fc, 'gallery') });
});

router.post('/gallery', uploadGallery.array('photos', 20), async (req, res) => {
  const folder = await folderIdOrEmpty('gallery', req.body.folder);
  try {
    const GalleryModel = require('../models/Gallery');
    const { category, caption } = req.body;
    if (!req.files || req.files.length === 0) {
      req.flash('error', 'Please select at least one image.');
      return res.redirect(backTo('gallery', folder));
    }
    const docs = req.files.map(f => ({
      url:      f.path,   // Cloudinary URL
      category: category || 'campus',
      caption:  caption  || '',
      folder
    }));
    await GalleryModel.insertMany(docs);
    req.flash('success', `${req.files.length} photo(s) uploaded to Cloudinary.`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Upload failed.');
  }
  res.redirect(backTo('gallery', folder));
});

router.post('/gallery/:id/edit', async (req, res) => {
  try {
    const GalleryModel = require('../models/Gallery');
    const photo = await GalleryModel.findById(req.params.id);
    if (!photo) { req.flash('error', 'Photo not found.'); return res.redirect('/admin/gallery'); }
    const CATEGORIES = ['convention', 'webinar', 'campaign', 'campus', 'outreach', 'all'];
    const update = {};
    if (typeof req.body.caption === 'string') update.caption = req.body.caption;
    if (CATEGORIES.includes(req.body.category)) update.category = req.body.category;
    if (req.body.folder !== undefined) update.folder = await folderIdOrEmpty('gallery', req.body.folder);
    await GalleryModel.findByIdAndUpdate(photo._id, update);
    req.flash('success', 'Photo updated.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Update failed.');
  }
  res.redirect(backTo('gallery', req.body.returnFolder || ''));
});

router.post('/gallery/:id/delete', async (req, res) => {
  try {
    const GalleryModel = require('../models/Gallery');
    const photo = await GalleryModel.findById(req.params.id);
    if (photo) {
      await deleteCloudinaryFile(photo.url);
      await photo.deleteOne();
    }
    req.flash('success', 'Photo deleted.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('gallery', req.body.returnFolder || ''));
});

/* ════════════════════════════════
   CHANGE PASSWORD
════════════════════════════════ */
router.get('/change-password', async (req, res) => {
  const settings = await getSettings();
  res.render('admin/change-password', { title: 'Change Password — Admin', settings });
});

router.post('/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      req.flash('error', 'New passwords do not match.');
      return res.redirect('/admin/change-password');
    }
    if (newPassword.length < 6) {
      req.flash('error', 'New password must be at least 6 characters.');
      return res.redirect('/admin/change-password');
    }

    const user = await User.findById(req.session.user.id);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/change-password');
    }

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      req.flash('error', 'Current password is incorrect.');
      return res.redirect('/admin/change-password');
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    req.flash('success', 'Password changed successfully!');
    res.redirect('/admin/change-password');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to change password.');
    res.redirect('/admin/change-password');
  }
});

/* ════════════════════════════════
   INSTITUTIONS / MSA
════════════════════════════════ */
router.get('/institutions', async (req, res) => {
  const fc = await folderContext('schools', req);
  const [settings, institutions] = await Promise.all([getSettings(), Institution.find(fc.itemFilter).sort({ order: 1 })]);
  res.render('admin/institutions', { title: 'Manage Member Schools — Admin', institutions, settings, ...folderLocals(fc, 'schools') });
});

router.post('/institutions', async (req, res) => {
  const folder = await folderIdOrEmpty('schools', req.body.folder);
  try {
    const count = await Institution.countDocuments();
    await Institution.create({
      ...req.body,
      quota:        parseInt(req.body.quota) || 0,
      dental_quota: parseInt(req.body.dental_quota) || 0,
      order: count + 1,
      folder
    });
    req.flash('success', 'Institution added.');
  } catch { req.flash('error', 'Failed to add institution.'); }
  res.redirect(backTo('schools', folder));
});

router.post('/institutions/:id/edit', async (req, res) => {
  try {
    const folderUpdate = req.body.folder !== undefined ? { folder: await folderIdOrEmpty('schools', req.body.folder) } : {};
    await Institution.findByIdAndUpdate(req.params.id, {
      ...req.body,
      quota:        parseInt(req.body.quota) || 0,
      dental_quota: parseInt(req.body.dental_quota) || 0,
      ...folderUpdate
    });
    req.flash('success', 'Institution updated.');
  } catch { req.flash('error', 'Update failed.'); }
  res.redirect(backTo('schools', req.body.returnFolder || ''));
});

router.post('/institutions/:id/delete', async (req, res) => {
  try {
    await Institution.findByIdAndDelete(req.params.id);
    req.flash('success', 'Institution removed.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('schools', req.body.returnFolder || ''));
});

/* ════════════════════════════════
   USERS
════════════════════════════════ */
router.get('/users', async (req, res) => {
  const [settings, users] = await Promise.all([getSettings(), User.find().sort({ createdAt: -1 })]);
  res.render('admin/users', { title: 'Manage Users — Admin', users, settings });
});

router.post('/users/:id/toggle-admin', async (req, res) => {
  try {
    if (req.params.id === req.session.user.id) {
      req.flash('error', 'Cannot change your own role.');
      return res.redirect('/admin/users');
    }
    const u = await User.findById(req.params.id);
    if (u) {
      u.role = u.role === 'admin' ? 'user' : 'admin';
      await u.save();
      req.flash('success', `${u.name}'s role updated to ${u.role}.`);
    }
  } catch { req.flash('error', 'Failed.'); }
  res.redirect('/admin/users');
});

router.post('/users/:id/delete', async (req, res) => {
  try {
    if (req.params.id === req.session.user.id) {
      req.flash('error', 'Cannot delete your own account.');
      return res.redirect('/admin/users');
    }
    await User.findByIdAndDelete(req.params.id);
    req.flash('success', 'User removed.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect('/admin/users');
});

/* ════════════════════════════════
   SETTINGS
════════════════════════════════ */
router.get('/settings', async (req, res) => {
  const settings = await getSettings();
  res.render('admin/settings', { title: 'Site Settings — Admin', settings });
});

router.post('/settings', uploadSite.fields([
  { name: 'heroImageFile',      maxCount: 1 },
  { name: 'watermarkImageFile', maxCount: 1 }
]), async (req, res) => {
  try {
    let s = await Settings.findOne();
    if (!s) s = new Settings();

    // Text fields
    const textFields = ['whatsappNumber','email','facebook','instagram','twitter','snapchat',
      'siteName','resPastQuestions','resClinicalGuides','resIFMSA','resScholarships',
      'resResearch','resNMAMDCN','watermarkText'];
    textFields.forEach(f => { if (req.body[f] !== undefined) s[f] = req.body[f]; });

    // Hero background image
    if (req.files?.heroImageFile?.[0]) {
      await deleteCloudinaryFile(s.heroImage);
      s.heroImage = req.files.heroImageFile[0].path;
    } else if (req.body.heroImage !== undefined) {
      s.heroImage = req.body.heroImage;
    }

    // Watermark image
    if (req.files?.watermarkImageFile?.[0]) {
      await deleteCloudinaryFile(s.watermarkImage);
      s.watermarkImage = req.files.watermarkImageFile[0].path;
    } else if (req.body.watermarkImage !== undefined) {
      s.watermarkImage = req.body.watermarkImage;
    }

    await s.save();
    req.flash('success', 'Settings saved.');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to save settings.');
  }
  res.redirect('/admin/settings');
});

/* ════════════════════════════════
   ACKNOWLEDGEMENT — ICT Director + Collaborators
════════════════════════════════ */
router.get('/acknowledgement', async (req, res) => {
  const fc = await folderContext('acknowledgement', req);
  const [settings, collaborators] = await Promise.all([
    getSettings(),
    Collaborator.find(fc.itemFilter).sort({ order: 1, createdAt: 1 })
  ]);
  res.render('admin/acknowledgement', { title: 'Manage Acknowledgement — Admin', collaborators, settings, ...folderLocals(fc, 'acknowledgement') });
});

// Update ICT Director (the lead)
router.post('/acknowledgement/director', memoryUpload.single('photoFile'), async (req, res) => {
  try {
    let s = await Settings.findOne();
    if (!s) s = new Settings();

    s.ictDirectorName = req.body.ictDirectorName || '';
    s.ictDirectorYear = req.body.ictDirectorYear || '';
    s.ictDirectorBio  = req.body.ictDirectorBio  || '';
    s.ackIntro        = req.body.ackIntro        || '';

    let imageError = null;
    if (req.file) {
      // Upload INSIDE the try/catch so a Cloudinary failure can't wipe out the save
      try {
        const url = await uploadBufferToCloudinary(req.file, 'acknowledgement');
        await deleteCloudinaryFile(s.ictDirectorPhoto);
        s.ictDirectorPhoto = url;
      } catch (e) {
        imageError = e;
        console.error('💥 Cloudinary upload failed (director):', e.message, 'http', e.http_code || e.error?.http_code || '?');
      }
    } else if (req.body.ictDirectorPhoto !== undefined && req.body.ictDirectorPhoto !== '') {
      s.ictDirectorPhoto = req.body.ictDirectorPhoto;
    }

    await s.save(); // text details are saved regardless of the photo

    if (imageError) {
      req.flash('error', `Details saved, but the photo could not be uploaded — ${cloudinaryReason(imageError)}.`);
    } else {
      req.flash('success', 'ICT Director details saved.');
    }
  } catch (err) {
    console.error('💥 Director save error:', err);
    req.flash('error', `Failed to save details: ${err.message}`);
  }
  res.redirect('/admin/acknowledgement');
});

// Update Web Developer (featured tier)
router.post('/acknowledgement/webdev', memoryUpload.single('photoFile'), async (req, res) => {
  try {
    let s = await Settings.findOne();
    if (!s) s = new Settings();

    s.webDevName = req.body.webDevName || '';
    s.webDevRole = req.body.webDevRole || 'Web Developer';
    s.webDevYear = req.body.webDevYear || '';
    s.webDevBio  = req.body.webDevBio  || '';

    let imageError = null;
    if (req.file) {
      try {
        const url = await uploadBufferToCloudinary(req.file, 'acknowledgement');
        await deleteCloudinaryFile(s.webDevPhoto);
        s.webDevPhoto = url;
      } catch (e) {
        imageError = e;
        console.error('💥 Cloudinary upload failed (webdev):', e.message, 'http', e.http_code || e.error?.http_code || '?');
      }
    } else if (req.body.webDevPhoto !== undefined && req.body.webDevPhoto !== '') {
      s.webDevPhoto = req.body.webDevPhoto;
    }

    await s.save();

    if (imageError) {
      req.flash('error', `Details saved, but the photo could not be uploaded — ${cloudinaryReason(imageError)}.`);
    } else {
      req.flash('success', 'Web Developer details saved.');
    }
  } catch (err) {
    console.error('💥 Web Developer save error:', err);
    req.flash('error', `Failed to save details: ${err.message}`);
  }
  res.redirect('/admin/acknowledgement');
});

// Add collaborator
router.post('/acknowledgement/collaborators', memoryUpload.single('photoFile'), async (req, res) => {
  const folder = await folderIdOrEmpty('acknowledgement', req.body.folder);
  try {
    const { name, role, bio } = req.body;
    const count = await Collaborator.countDocuments();

    let photo = req.body.photo || '';
    let imageError = null;
    if (req.file) {
      try {
        photo = await uploadBufferToCloudinary(req.file, 'acknowledgement');
      } catch (e) {
        imageError = e;
        console.error('💥 Cloudinary upload failed (add collaborator):', e.message, 'http', e.http_code || e.error?.http_code || '?');
      }
    }

    await Collaborator.create({ name, role, bio, photo, order: count + 1, folder });

    if (imageError) {
      req.flash('error', `${name} was added, but the photo could not be uploaded — ${cloudinaryReason(imageError)}.`);
    } else {
      req.flash('success', `${name} added as a collaborator.`);
    }
  } catch (err) {
    console.error('💥 Add collaborator error:', err);
    req.flash('error', `Failed to add collaborator: ${err.message}`);
  }
  res.redirect(backTo('acknowledgement', folder));
});

// Edit collaborator
router.post('/acknowledgement/collaborators/:id/edit', memoryUpload.single('photoFile'), async (req, res) => {
  try {
    const collab = await Collaborator.findById(req.params.id);
    if (!collab) { req.flash('error', 'Collaborator not found.'); return res.redirect('/admin/acknowledgement'); }

    let photo = collab.photo;
    let imageError = null;
    if (req.file) {
      try {
        const url = await uploadBufferToCloudinary(req.file, 'acknowledgement');
        await deleteCloudinaryFile(collab.photo);
        photo = url;
      } catch (e) {
        imageError = e;
        console.error('💥 Cloudinary upload failed (edit collaborator):', e.message, 'http', e.http_code || e.error?.http_code || '?');
      }
    } else if (req.body.photo !== undefined && req.body.photo !== '') {
      photo = req.body.photo;
    }

    const folderUpdate = req.body.folder !== undefined ? { folder: await folderIdOrEmpty('acknowledgement', req.body.folder) } : {};
    await Collaborator.findByIdAndUpdate(req.params.id, {
      name: req.body.name,
      role: req.body.role,
      bio:  req.body.bio,
      photo,
      ...folderUpdate
    });

    if (imageError) {
      req.flash('error', `Details updated, but the new photo could not be uploaded — ${cloudinaryReason(imageError)}.`);
    } else {
      req.flash('success', 'Collaborator updated.');
    }
  } catch (err) {
    console.error('💥 Edit collaborator error:', err);
    req.flash('error', `Update failed: ${err.message}`);
  }
  res.redirect(backTo('acknowledgement', req.body.returnFolder || ''));
});

// Delete collaborator
router.post('/acknowledgement/collaborators/:id/delete', async (req, res) => {
  try {
    const collab = await Collaborator.findById(req.params.id);
    if (collab) {
      await deleteCloudinaryFile(collab.photo);
      await collab.deleteOne();
    }
    req.flash('success', 'Collaborator removed.');
  } catch { req.flash('error', 'Delete failed.'); }
  res.redirect(backTo('acknowledgement', req.body.returnFolder || ''));
});

module.exports = router;
