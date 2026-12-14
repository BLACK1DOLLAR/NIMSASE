import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';

/*
  ActionForm: a <form> that sends in the background (Formspree JSON API) and
  tells its ActionButton how it is going. Without JavaScript it still posts
  normally, because action and method stay on the element.

  ActionButton: the pill submit button. idle -> loading (shrinks to bouncing
  dots) -> success or error (widens to a tick or alert message) -> idle.
*/

const FormStatus = createContext({ status: 'idle' });

export function ActionForm({ action, method = 'POST', children, onSuccess, ...rest }) {
  const [status, setStatus] = useState('idle');
  const timer = useRef(null);

  const settle = (next, ms) => {
    setStatus(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), ms);
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (status === 'loading') return;
    const form = e.currentTarget;
    setStatus('loading');
    const started = Date.now();
    let ok = false;
    try {
      const res = await fetch(action, {
        method,
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      ok = res.ok;
    } catch {
      ok = false;
    }
    // Keep the dots up long enough to be seen, even on a fast connection.
    const wait = Math.max(0, 900 - (Date.now() - started));
    setTimeout(() => {
      if (ok) {
        form.reset();
        onSuccess?.();
        settle('success', 3200);
      } else {
        settle('error', 3600);
      }
    }, wait);
  }

  return (
    <FormStatus.Provider value={{ status }}>
      <form action={action} method={method} onSubmit={handleSubmit} {...rest}>
        {children}
      </form>
    </FormStatus.Provider>
  );
}

export function ActionButton({
  children,
  icon: Icon,
  successText = 'Sent',
  errorText = "Didn't send. Try again",
  block = false,
  className = '',
}) {
  const { status } = useContext(FormStatus);
  const ref = useRef(null);
  const lastWidth = useRef(null);

  // Animate width between states: pin the old width, measure the new one,
  // then let the CSS transition run between them.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = lastWidth.current;
    el.style.width = '';
    const natural = el.getBoundingClientRect().width;
    const to = status === 'loading' ? Math.min(84, natural) : natural;
    if (from != null && Math.abs(from - to) > 1) {
      el.style.width = `${from}px`;
      void el.offsetWidth;
      el.style.width = `${to}px`;
    } else if (status === 'loading') {
      el.style.width = `${to}px`;
    }
    lastWidth.current = to;
  }, [status]);

  const onEnd = (e) => {
    // Once it has settled outside loading, hand width back to CSS.
    if (e.propertyName === 'width' && status !== 'loading') {
      ref.current.style.width = '';
    }
  };

  let content;
  if (status === 'loading') {
    content = <span className="ab-dots" aria-hidden="true"><i /><i /><i /></span>;
  } else if (status === 'success') {
    content = <><span className="ab-ic"><Check size={18} strokeWidth={2.25} aria-hidden="true" /></span><span>{successText}</span></>;
  } else if (status === 'error') {
    content = <><span className="ab-ic"><AlertCircle size={18} strokeWidth={2} aria-hidden="true" /></span><span>{errorText}</span></>;
  } else {
    content = <>{Icon && <span className="ab-ic ab-ic--idle"><Icon size={18} strokeWidth={2} aria-hidden="true" /></span>}<span>{children}</span></>;
  }

  return (
    <>
      <button
        ref={ref}
        type="submit"
        className={`action-btn action-btn--${status}${block ? ' action-btn--block' : ''} ${className}`.trim()}
        aria-busy={status === 'loading'}
        onTransitionEnd={onEnd}
      >
        {content}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'loading' ? 'Sending' : status === 'success' ? successText : status === 'error' ? errorText : ''}
      </span>
    </>
  );
}
