// The head-to-head page body: both real wraps, a winner per category, the
// overall winner by 2026 Score, and a share that pre-fills the friend's handle.

import { versusShareText, compare, type Side } from "@/lib/wrapped/versus";
import { windowLabel, type WrapStats } from "@/lib/wrapped/metrics";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { type WrappedBasePath, wrappedHref } from "@/lib/wrapped/routing";
import { loadWrapForRequest, WrapNotice } from "./wrap-story-view";
import { ShareButton } from "./share-button";
import { WrappedFooter, WrappedHeader } from "./site-chrome";

const n = (value: number) => value.toLocaleString("en-US");

function Fighter({ stats, score, won, href }: { stats: WrapStats; score: number; won: boolean; href: string }) {
  return (
    <a className="wrv-fighter" data-won={won ? "true" : "false"} href={href}>
      {stats.avatarUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- a GitHub avatar at a fixed size
        <img src={stats.avatarUrl} alt="" width={72} height={72} className="wrv-avatar" />
      )}
      <span className="wrv-handle">@{stats.login}</span>
      <span className="wrv-score">{n(score)}</span>
      <span className="wrv-label">{won ? "2026 Score · Outshipped" : "2026 Score"}</span>
    </a>
  );
}

export async function VersusView({ a, b, base, publicUrl }: { a: string; b: string; base: WrappedBasePath; publicUrl: string }) {
  const [left, right] = await Promise.all([loadWrapForRequest(a), loadWrapForRequest(b)]);
  const failed = [left, right].find((result) => !result.ok || result.snapshot?.hidden);
  if (!left.ok || !right.ok || left.snapshot?.hidden || right.snapshot?.hidden) {
    const which = failed === left ? a : b;
    const reason = failed && !failed.ok ? failed.reason : "hidden";
    const message =
      reason === "queued"
        ? `@${which} is in line for their wrap. Refresh in a little while.`
        : reason === "not_found" || reason === "invalid"
          ? `There's no GitHub user called @${which}.`
          : reason === "organization"
            ? `@${which} is an organization. Head-to-heads are between builders.`
            : reason === "bot"
              ? `@${which} is a bot account.`
              : reason === "hidden"
                ? `@${which} hid their wrap.`
                : "GitHub didn't answer just now, so there's nothing to compare. Nothing is made up in its place.";
    return (
      <WrapNotice backHref={wrappedHref(base, "/")} backLabel="Wrap your own 2026">
        <p>{message}</p>
      </WrapNotice>
    );
  }

  const result = compare(left.stats, right.stats);
  const won = (side: Side) => result.overall === side;
  const headline =
    result.overall === "tie"
      ? `@${left.stats.login} and @${right.stats.login} are level`
      : `@${(result.overall === "a" ? left : right).stats.login} outshipped @${(result.overall === "a" ? right : left).stats.login}`;

  return (
    <div className="wr wrw" data-theme="paper">
      <WrappedHeader base={base} />
      <main className="wrv">
        <p className="wrw-eyebrow">Head-to-head · {WRAP_YEAR}</p>
        <h1 className="wrv-title">{headline}</h1>

        <div className="wrv-fighters">
          <Fighter stats={left.stats} score={result.scoreA} won={won("a")} href={wrappedHref(base, `/@${a}/${WRAP_YEAR}`)} />
          <span className="wrv-vs" aria-hidden="true">
            vs
          </span>
          <Fighter stats={right.stats} score={result.scoreB} won={won("b")} href={wrappedHref(base, `/@${b}/${WRAP_YEAR}`)} />
        </div>

        <table className="wrv-table">
          <caption className="wr-visually-hidden">Category by category</caption>
          <thead>
            <tr>
              <th scope="col">@{left.stats.login}</th>
              <th scope="col">Category</th>
              <th scope="col">@{right.stats.login}</th>
            </tr>
          </thead>
          <tbody>
            {result.categories.map((row) => (
              <tr key={row.id}>
                <td data-won={row.winner === "a" ? "true" : "false"}>
                  {n(row.a)}
                  {row.aAtLeast ? "+" : ""}
                  {row.suffix ?? ""}
                </td>
                <th scope="row">{row.label}</th>
                <td data-won={row.winner === "b" ? "true" : "false"}>
                  {n(row.b)}
                  {row.bAtLeast ? "+" : ""}
                  {row.suffix ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="wrv-tally">
          Categories won: @{left.stats.login} {result.winsA}, @{right.stats.login} {result.winsB}. The overall winner is decided by 2026 Score.
        </p>

        <div className="wrv-actions">
          <ShareButton
            url={publicUrl}
            text={versusShareText(left.stats.login, right.stats.login, result, publicUrl, WRAP_YEAR)}
            title={`@${left.stats.login} vs @${right.stats.login}: Outship Wrapped ${WRAP_YEAR}`}
            tier=""
          />
          <a className="wr-btn" href={wrappedHref(base, "/")}>
            Wrap your own {WRAP_YEAR}
          </a>
        </div>

        <form className="wrw-form" method="get" action={wrappedHref(base, "/go")}>
          <input type="hidden" name="vs" value={a} />
          <label htmlFor="wrv-u" className="wr-visually-hidden">
            Challenge someone else
          </label>
          <input id="wrv-u" name="u" placeholder="Challenge someone else" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} />
          <button type="submit">Compare</button>
        </form>

        <p className="wrw-depth">
          Public GitHub data, {windowLabel(left.stats)}, {WRAP_YEAR}. <a href={wrappedHref(base, "/how-ranking-works")}>How the 2026 Score works</a>.
        </p>
      </main>
      <WrappedFooter />
    </div>
  );
}
