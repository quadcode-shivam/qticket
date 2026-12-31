import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap">
      <div className="glass card col center">
        <img className="art" src="/art/search.png" alt="" width={160} />
        <h1>Page not found</h1>
        <Link className="btn" href="/">Go to home</Link>
      </div>
    </div>
  );
}
