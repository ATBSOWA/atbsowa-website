import { signIn } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  missing: 'Enter your email and password.',
  credentials: 'That email and password did not match.',
  not_authorised: 'That account is not on the committee admin list.',
  session: 'Your session expired. Please sign in again.'
};

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const error = searchParams?.error ? MESSAGES[searchParams.error] || 'Sign in failed.' : null;
  const logo = (process.env.NEXT_PUBLIC_ASSET_BASE || '') + '/atbsowa-logo.png';

  return (
    <div className="login-wrap">
      <div className="login-card">
        <img src={logo} alt="ATBSOWA" />
        <h1>Committee sign in</h1>
        <div className="sub">This area is for the ATBSOWA committee. Member accounts are separate.</div>
        {error && <div className="alert err">{error}</div>}
        <form action={signIn}>
          <div className="field">
            <label className="fl" htmlFor="email">
              Email
            </label>
            <input className="in" id="email" name="email" type="email" autoComplete="username" required />
          </div>
          <div className="field">
            <label className="fl" htmlFor="password">
              Password
            </label>
            <input className="in" id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button className="btn p" type="submit">
            Sign in
          </button>
        </form>
        <p className="note" style={{ marginTop: 18 }}>
          Forgotten your password? A super admin can send you a reset link from the Admin users page.
        </p>
      </div>
    </div>
  );
}
