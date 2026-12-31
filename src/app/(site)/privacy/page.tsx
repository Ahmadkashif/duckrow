// DRAFT. A lawyer must review this page before launch, and the owner must add the company's name and address.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What we store, why, and how to delete it." };
export default function Page() {
  return (
    <article className="prose">
      <h1>Privacy</h1>
      <h2>What we store</h2>
      <p><strong>About you:</strong> your name, email address, a scrambled form of your password, and the address your device connects from, which we use to stop misuse.</p>
      <p><strong>About your center:</strong> rooms, headcounts by age, and the names, hours, phone numbers and email addresses of the staff you enter. Also your plans, who approved them, and when a teacher said they saw theirs.</p>
      <p><strong>On your device:</strong> a sign-in cookie, and nothing else.</p>
      <h2>What we don&apos;t do</h2>
      <p>We don&apos;t sell data, show advertising or use tracking cookies. We don&apos;t ask for children&apos;s names. A sign-in report is read on your computer, and only the headcounts you save are sent to us.</p>
      <h2>Who else handles it</h2>
      <p>The companies that send our email and, once they are switched on, take our payments. They get only what they need for that.</p>
      <h2>Staff</h2>
      <p>The center decides which staff to enter. If you work there and want your details changed or deleted, ask your director, or <Link href="/contact">write to us</Link>.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete it. Deleting a person, a workspace or your account deletes its data at once from the live system. Backups are overwritten later. Approved plans keep the names that were on them until the workspace is deleted. Sample centers are deleted after about 24 hours.</p>
      <h2>Your rights</h2>
      <p>You can download or delete your data yourself, under Workspace and Account. For anything else, <Link href="/contact">write to us</Link>.</p>
    </article>
  );
}
