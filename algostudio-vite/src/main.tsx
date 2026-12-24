import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { ToastProvider } from './components/ui';
import { installASX } from './api/expenses';
import { rememberSignupSource } from './calculator/attribution';

// A visit from the rate calculator's sign-up button: keep its referral through Google sign-in.
rememberSignupSource();

// No global CSS here: the prototype screens bring their own styles.
// Tailwind (src/index.css) loads only with the brand-link pages.
installASX().then(() => createRoot(document.getElementById('root')!).render(
  // No StrictMode: the prototype logic decorates the DOM once on mount.
  <ToastProvider>
    <RouterProvider router={router} />
  </ToastProvider>,
));
