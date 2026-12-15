// Parses a Postgres connection string into connection options WITHOUT
// requiring the password to be URL-encoded: passwords copied from Supabase
// often contain characters such as % # @ / ? that break normal URL parsing
// ("URIError: URI malformed").
//   postgresql://USER:PASSWORD@HOST:PORT/DATABASE?params
// The password is everything between the first ":" after the user and the
// LAST "@", so "@" inside the password is fine too.

export class DbUrlError extends Error {}

function decodeLoose(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // not valid %-encoding: the characters are meant literally
  }
}

export function parseDbUrl(raw) {
  const url = String(raw ?? "").trim();
  const m =
    /^postgres(?:ql)?:\/\/([^:@/]+)(?::([\s\S]*))?@([^@/:?]+)(?::(\d+))?\/([^?]*)(?:\?(.*))?$/.exec(
      url,
    );
  if (!m) {
    throw new DbUrlError(
      "DATABASE_URL is not a postgres connection string. Expected " +
        "postgresql://USER:PASSWORD@HOST:5432/postgres (Supabase → Connect → Session pooler).",
    );
  }
  const [, user, rawPassword = "", host, port = "5432", database, query = ""] = m;
  if (/^\[.*\]$/.test(rawPassword) || /YOUR-PASSWORD/i.test(rawPassword)) {
    throw new DbUrlError(
      "DATABASE_URL still contains the placeholder [YOUR-PASSWORD]. Replace it — including " +
        "the [ ] brackets — with the database password.",
    );
  }
  const params = new URLSearchParams(query);
  return {
    host,
    port: Number(port),
    database: decodeLoose(database || "postgres"),
    username: decodeLoose(user),
    password: decodeLoose(rawPassword),
    sslmode: params.get("sslmode") || undefined,
  };
}
