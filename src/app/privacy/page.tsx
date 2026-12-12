import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "privacy — outship",
};

const UPDATED = "december 12, 2026";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <SiteShell>
      <article className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-20 leading-relaxed">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-medium sm:text-4xl">privacy policy</h1>
          <p className="text-sm text-text-muted-2">last updated {UPDATED}</p>
        </div>

        <p className="text-text-muted-1">
          this covers outship (outship.dev), outship wrapped and word
          (word.outship.dev), all run by BlindspotLab Limited. short version: we keep what&apos;s
          needed to show what you shipped, nothing is sold, there are no ad
          trackers, optional page analytics stays off until you allow it, and
          anything you put onchain is public and permanent.
        </p>

        <Section title="when you sign in with github">
          <p>
            we store your github user id and username, the id of your
            outship github app installation, the primary verified email
            address on your github account, and the public profile fields
            you&apos;ve set on github: name, bio, location, website and x
            username. those profile fields are shown on your public profile,
            and refreshed each time you sign in. github gives us a temporary
            token during sign-in; we use it to read your profile, that email
            address, which installations you can see and your contribution
            history, then discard it. we never store it.
          </p>
          <p>
            the contribution history is what github&apos;s own contribution
            graph shows: how many contributions you made on each day of the
            last year, and totals for commits, pull requests, reviews and
            private contributions. no repository names. we refresh it at most
            once a day, when you sign in, and show it on your profile.
          </p>
        </Section>

        <Section title="ships">
          <p>
            for repositories where the outship github app is installed, we
            record published releases, pull requests merged into the default
            branch, and pushes to it: the repository name, the release tag or
            pull request number, the commit, the time, and whether the
            repository is private. you choose which repositories the app can
            see, and can change that on github at any time.
          </p>
          <p>
            when the app is installed, or gains a repository, we also import
            the last 12 months of that repository&apos;s published releases,
            merged pull requests and commits to the default branch, with the
            same details, so your history counts from day one. imported ships
            are marked as imported, and they never trigger the one-time claim
            comment.
          </p>
          <p>
            ships from public repositories appear on your public profile and
            the leaderboard. ships from private repositories count toward
            your score, but their repository name and tag are never shown
            publicly; only you see them, on your own dashboard.
          </p>
          <p>
            public profiles show Shipmarks calculated from public-repository
            ships, plus a Founding Builder mark for accounts claimed during
            Outship&apos;s first public launch week (Nov 15–22, 2026 UTC). That mark
            uses the account claim time; private-repository ships and stored
            Shipmark snapshots are not used to calculate public activity marks.
          </p>
        </Section>

        <Section title="unclaimed profiles">
          <p>
            if you author a merged pull request, a release or a push in a
            repository where someone else installed the app, that ship is
            credited to you, and outship shows it on a profile at your github
            username even if you&apos;ve never signed up. that profile is
            clearly marked unclaimed, holds only public github activity (your
            username, avatar and ships from public repositories), isn&apos;t
            ranked, and asks search engines not to index it. we don&apos;t
            have your email address or anything else about you.
          </p>
          <p>
            the first time one of your pull requests is merged in a public
            repository whose owner allows it, the outship github app may leave
            one short comment on that pull request saying the profile exists
            and how to claim or hide it. it happens at most once per person,
            ever, and repository owners can switch it off. we never use commit
            email addresses to contact anyone.
          </p>
          <p>
            what the outship github app is allowed to do, as github&apos;s
            install screen shows it: read-only access to repository contents
            (github puts commits and releases under that one permission; we
            only ask for releases, pull requests and commits, never files or
            diffs, and store none of your code), and read and write access to
            pull requests. that write access is used for one thing, the
            comment above. the app can&apos;t change your code.
          </p>
          <p>
            to take a profile down, sign in with github and switch on
            &ldquo;hide my profile&rdquo;: the public page then returns not
            found and you disappear from the leaderboard, index and streaks,
            while your ships keep counting privately. or email us and
            we&apos;ll remove it.
          </p>
        </Section>

        <Section title="onchain attestations">
          <p>
            attesting a ship is optional. if you do, we store the wallet
            address you attest with on your account (one per profile), sign
            the ship&apos;s details with outship&apos;s key, and your wallet
            sends a transaction on base. the attestation (your wallet
            address, the repository, ship type, identifier, commit, time,
            score, your github username and outship&apos;s id for the ship)
            becomes public and permanent on the blockchain. that links your
            wallet and username to your ships for anyone to see. we store the
            attestation&apos;s id and transaction hash after reading them back
            from base. nobody, including us, can delete or edit data once
            it&apos;s onchain.
          </p>
        </Section>

        <Section title="the API">
          <p>
            outship&apos;s public API returns the same public information as
            outship&apos;s public pages: your username, avatar, score, tier,
            streaks, ranks and ships from public repositories. it never lists
            or confirms ships from private repositories, and a hidden profile
            doesn&apos;t appear in it. for API keys we store their name, who
            they were issued to, a hash of the key, and a daily request count.
            we use the IP address of requests made without a key for rate
            limiting, held for up to two days.
          </p>
        </Section>

        <Section title="email">
          <p>
            we only use email addresses to send outship email, never for
            ads, and we never sell or share them.
          </p>
          <p>
            if you signed in with github, we send one welcome email and,
            when needed, messages about your account, including the occasional
            personal note from outship&apos;s founder when something new
            launches, like outship wrapped. Shipmark award notices are on by
            default; turning them off from profile settings also stops those
            notes.
            the weekly ship recap stays off until you switch it on from your
            profile or confirm the signup email.
          </p>
          <p>
            if you join the weekly ship recap from the signup form, we store
            your email address and send one email asking you to confirm. the
            recap only starts once you do; if you don&apos;t, you won&apos;t
            receive the recap. it includes Shipmarks earned in the past week
            when account notices are on. every recap has a one-click
            unsubscribe link, and you can always email us to be removed. we
            keep a record that an address unsubscribed so it stays
            unsubscribed.
          </p>
        </Section>

        <Section title="outship wrapped">
          <p>
            anyone can type a public github username to see that person&apos;s
            year on github. we read it from github&apos;s api using only
            public data: daily contribution counts, totals for commits, pull
            requests, reviews and issues, merged pull requests, releases and
            new repositories on public repositories, the names, descriptions
            and languages of their top public repositories, and their public
            profile name and picture. private work appears only as the single
            count github itself shows publicly, and only if that person chose
            to show private contributions on their github profile. no private
            repository is ever named.
          </p>
          <p>
            we store that wrap for each username and year, with the score
            computed from it, so it loads quickly and can be ranked. if the
            location on a public github profile clearly names one country, we
            store that country&apos;s code for country rankings; signed-in
            owners can remove it. it&apos;s
            refreshed from github at most once a day and stops changing after
            the year ends. ranks are worked out from every stored wrap;
            someone else&apos;s wrap only ever counts towards yours as a
            number. a wrap shows as unclaimed until its owner signs in with
            github.
          </p>
          <p>
            a few lines in a wrap&apos;s story are written by an AI model,
            through openrouter, from that wrap&apos;s public numbers and public
            repository names and descriptions only; private counts are never
            sent. slides with an AI-written line say so.
          </p>
          <p>
            if you sign in with github, the temporary token from that sign-in
            is also used once to rebuild your own wrap, so it can include the
            private contribution counts github shows you. counts only, never
            repository names. the token is then discarded, never stored.
          </p>
          <p>
            to stop abuse we use your ip address to rate-limit wrap requests;
            those counters are short-lived and cleared regularly. we count
            visits, wraps and shares as daily totals only, with nothing that
            identifies you. if you&apos;re signed in, you can hide your own wrap
            from its page at any time. anyone, with or without an account, can
            ask us to hide or delete a wrap by writing to{" "}
            <a href="mailto:support@mail.outship.dev" className="text-base-blue hover:underline">
              support@mail.outship.dev
            </a>
            .
          </p>
        </Section>

        <Section title="word">
          <p>
            when you count a page, we fetch it from our servers and store the
            address (with any query string removed), the counts, and the
            time, so the result has a shareable link. a site only appears on
            word&apos;s leaderboard if someone opts it in. to stop abuse, we
            use your ip address for rate limiting and hold it for up to an
            hour.
          </p>
        </Section>

        <Section title="cookies and browser storage">
          <p>
            only what sign-in needs: a signed session cookie that lasts 30
            days, a cookie with no data in it that tells the menu you&apos;re
            signed in, and short-lived cookies (10 minutes, removed when
            sign-in finishes) that protect the github sign-in step and carry
            where it started: a friend&apos;s invite, or an AI assistant link
            such as chatgpt or ?ref=ai. we count sign-ups from AI assistants
            only as totals by assistant, never linked to you. session storage remembers if you
            dismissed the install prompt until the tab closes. optional
            analytics uses no cookies. we save your analytics choice in local
            storage on this browser for up to 180 days so your choice is
            remembered. that preference is not used to track you.
          </p>
        </Section>

        <Section title="analytics">
          <p>
            optional cloudflare web analytics is off unless you choose to
            allow it. if enabled, it sets no cookies, doesn&apos;t fingerprint
            your browser and doesn&apos;t follow you across sites: it records
            which page loaded, the referring site, your rough location
            (country) and device type. you can reject it or change your choice
            at any time using &ldquo;privacy choices&rdquo; in the footer. if
            you turn it off after allowing it, the current page reloads so the
            beacon stops. we also record when builders sign in, to count
            active builders. nothing from either is sold or used for ads.
          </p>
        </Section>

        <Section title="who else handles data">
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>cloudflare: hosting, our database, sending email, and optional cookieless page-view counts if you allow analytics</li>
            <li>github: sign-in, and the ship data its app sends us</li>
            <li>openrouter: writes a few short lines for outship wrapped from a wrap&apos;s public numbers and public repository names; nothing private is sent</li>
            <li>base and the ethereum attestation service: attestations you choose to make</li>
            <li>zoho: our support inbox</li>
            <li>arcapush: the &ldquo;featured on arcapush&rdquo; badge in the footer is an image your browser loads from arcapush.com, another blindspotlab product; we send it no referrer</li>
          </ul>
          <p>we don&apos;t sell or rent your data to anyone.</p>
        </Section>

        <Section title="your choices">
          <p>
            you can uninstall the github app or narrow its repositories on
            github, hide your profile from your dashboard, switch off claim
            invitations in your repositories, unsubscribe from email, and ask
            us to delete your account,
            ships, email address and any outship wrapped wrap by writing to{" "}
            <a href="mailto:support@mail.outship.dev" className="text-base-blue hover:underline">
              support@mail.outship.dev
            </a>
            . onchain attestations can&apos;t be deleted by anyone.
          </p>
        </Section>

        <Section title="changes">
          <p>
            if this policy changes, we&apos;ll update it here and change the
            date at the top. questions:{" "}
            <Link href="/contact" className="text-base-blue hover:underline">
              contact
            </Link>
            .
          </p>
        </Section>
      </article>
    </SiteShell>
  );
}
