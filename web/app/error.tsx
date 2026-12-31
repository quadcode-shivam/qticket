'use client';
export default function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="wrap">
      <div className="glass card col center">
        <img className="art" src="/art/wifi.png" alt="" width={160} />
        <h1>Something went wrong</h1>
        <button className="btn" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
