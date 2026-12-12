// Build a password field with a visibility control.
function passwordField(name, title, autocomplete) {
  return `<label for="${name}">${title}</label><div class="password">
    <input id="${name}" name="${name}" type="password" required ${autocomplete === 'new-password' ? 'minlength="8"' : ''} autocomplete="${autocomplete}">
    <button class="eye" type="button" data-action="eye" aria-label="Show password" aria-pressed="false">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.8"/></svg>
    </button></div>`;
}

// Share the account form layout across sign-in, registration, and password recovery.
export function authPage(name, { demo, session }) {
  // Choose the title, instructions, and submit label for the active account screen.
  const content = {
    login: ['Sign in', 'Access your loans and profile.', 'Sign in'],
    register: [
      'Create an account',
      'Join BookHub to borrow books.',
      'Register',
    ],
    forgot: [
      'Forgot password',
      'Enter the email you used to register.',
      'Send reset email',
    ],
    password: [
      'Change password',
      session
        ? 'Choose a new password with at least eight characters.'
        : 'Sign in or open your password reset link to continue.',
      'Update password',
    ],
  };
  const [title, description, button] = content[name];
  const password = name === 'password';
  // Password changes require an active session, including sessions restored by reset links.
  const maySubmit = !password || session;
  return `<section class="frame auth-layout"><div class="auth-card"><h1>${title}</h1><p class="muted">${description}</p>
    ${
      demo && name === 'login'
        ? `<div class="panel"><p>Demo mode uses sample data stored in this browser.</p><div class="actions">
       <button class="secondary" data-action="demo" data-id="member">Try reader</button>
       <button class="secondary" data-action="demo" data-id="admin">Try admin</button></div></div>`
        : ''
    }
    ${demo ? '<p class="muted">Email and password features require a connected Supabase project.</p>' : ''}
    ${
      maySubmit
        ? `<form class="form" data-form="${name}">
      ${name === 'register' ? '<label>Full name<input name="full_name" required maxlength="120" autocomplete="name"></label>' : ''}
      ${
        name === 'login'
          ? '<label>Email or username<input name="email" type="text" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>'
          : password
            ? ''
            : '<label>Email<input name="email" type="email" required autocomplete="email"></label>'
      }
      ${name === 'forgot' ? '' : passwordField('password', password ? 'New password' : 'Password', name === 'login' ? 'current-password' : 'new-password')}
      ${password || name === 'register' ? passwordField('confirm_password', 'Confirm password', 'new-password') : ''}
      <button class="primary" ${demo ? 'disabled' : ''}>${button}</button>
      <p class="error-text" role="alert" hidden></p></form>`
        : ''
    }
      <div class="auth-links">
        ${name !== 'login' ? '<a class="link" href="#login">Sign in</a>' : '<a class="link" href="#register">Register</a>'}
        ${name !== 'forgot' ? '<a class="link" href="#forgot">Forgot password?</a>' : ''}
        ${name === 'login' ? '<a class="link" href="#password">Change password</a>' : ''}
      </div></div></section>`;
}
