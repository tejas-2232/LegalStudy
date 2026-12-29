import type { ReactNode } from "react";
import { LockKeyhole, Scale } from "lucide-react";
import "./account-welcome.css";

export function AccountWelcome({
  online,
  children,
}: {
  online: boolean;
  children: ReactNode;
}) {
  return (
    <AccountPage
      title={online ? "Your study library" : "Welcome back"}
      intro={
        online
          ? "Sign in with Google to read, review flashcards, and pick up where you left off."
          : "Sign in with the Google account you linked to this library to continue studying."
      }
      note={
        online
          ? "Open your library on your phone or laptop with the same account."
          : "Your study materials are still saved in this browser."
      }
    >
      {children}
    </AccountPage>
  );
}

export function AccountPage({
  title,
  intro,
  note,
  children,
}: {
  title: string;
  intro?: ReactNode;
  note: string;
  children: ReactNode;
}) {
  return (
    <main className="accountWelcome" aria-labelledby="account-welcome-title">
      <section className="accountWelcomeCard">
        <div className="accountWelcomeContent">
          <div className="accountWelcomeBrand">
            <div className="accountWelcomeMark">
              <Scale size={27} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <span>Lawloop</span>
          </div>
          <h1 id="account-welcome-title">{title}</h1>
          {intro && <p className="accountWelcomeIntro">{intro}</p>}
          <div className="accountWelcomeActions">{children}</div>
          <p className="accountWelcomeNote">
            <LockKeyhole size={19} aria-hidden="true" />
            <span>{note}</span>
          </p>
        </div>
        <div className="accountWelcomeArt" aria-hidden="true" />
      </section>
    </main>
  );
}
