import { approvedUrl } from "./knowledge.mjs";
export class LocalKnowledgeClient {
  constructor({ send = fetch } = {}) {
    this.send = send;
  }
  async retrieve({ domain, language, now = new Date() }) {
    if (
      !["benefits", "education", "employment", "general"].includes(domain) ||
      !["he", "en"].includes(language)
    )
      return [];
    try {
      // Public topic/language only. No soldier packet, history, credentials or IDs.
      const r = await this.send(
        `http://127.0.0.1:43129/knowledge?domain=${domain}&language=${language}`,
        { signal: AbortSignal.timeout(1500), redirect: "error" },
      );
      if (!r.ok) return [];
      let size = 0;
      const parts = [];
      for await (const p of r.body) {
        size += p.length;
        if (size > 100000) return [];
        parts.push(p);
      }
      const data = JSON.parse(Buffer.concat(parts).toString("utf8"));
      if (!Array.isArray(data.items) || data.items.length > 8) return [];
      return data.items.flatMap((x) => {
        const {
          id,
          title,
          body,
          version,
          reviewed_at,
          expires_at,
          url,
          publisher,
          kind,
          priority,
          qualified,
        } = x;
        if (
          typeof id !== "string" ||
          id.length > 83 ||
          !id.endsWith("-" + language) ||
          typeof title !== "string" ||
          title.length > 200 ||
          typeof body !== "string" ||
          body.length > 4500 ||
          !Number.isSafeInteger(version) ||
          version < 1 ||
          typeof reviewed_at !== "string" ||
          typeof expires_at !== "string" ||
          !(new Date(reviewed_at) <= now && new Date(expires_at) > now)
        )
          return [];
        if (kind === "guidance") {
          if (
            domain === "benefits" ||
            url !== null ||
            publisher !== null ||
            typeof qualified !== "boolean" ||
            !Number.isInteger(priority) ||
            priority < 51 ||
            priority > 90
          )
            return [];
        } else if (
          kind !== "official" ||
          typeof url !== "string" ||
          !approvedUrl(url) ||
          url.length > 1000 ||
          typeof publisher !== "string" ||
          publisher.length > 200 ||
          priority !== 100 ||
          qualified !== false
        )
          return [];
        // Never forward unexpected fields from a local service to a model.
        return [
          {
            id,
            title,
            body,
            version,
            reviewed_at,
            expires_at,
            url,
            publisher,
            kind,
            priority,
            qualified,
          },
        ];
      });
    } catch {
      return [];
    }
  }
}
