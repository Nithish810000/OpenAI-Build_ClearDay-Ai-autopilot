import Link from "next/link";
export default function Home() {
 return <main className="landing"><Link className="brand" href="/">ClearDay</Link>
 <p className="eyebrow">Paperwork, with a next step.</p><h1>Less mental load.<br/><em>More clear days.</em></h1>
 <p>Bring your bills, forms, and reminders together. Check the source, catch conflicting dates, and decide what happens next.</p>
 <div className="landing-actions"><Link className="auth-submit" href="/sign-up">Create your private plan →</Link><Link href="/sign-in">Sign in</Link></div>
 <section className="landing-features"><article><h2>Keep the evidence</h2><p>Every action links to the source excerpt it came from.</p></article><article><h2>See what disagrees</h2><p>Different dates stay visible so you can resolve them.</p></article><article><h2>Stay in control</h2><p>Review a draft or export a calendar event. You choose the next step.</p></article></section>
 </main>;
}
