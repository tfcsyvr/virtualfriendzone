// WordPress REST client. Replaces the Base44 SDK client: same call shapes the
// app already uses (entities.*, functions.invoke, auth.*), backed by this
// plugin's REST API under /wp-json/b44app/v1. Authentication is the normal
// WordPress login cookie plus the REST nonce injected by the plugin.

const cfg = () => window.B44_CONFIG || {};

function buildUrl(path, query) {
  const base = String(cfg().restUrl || "");
  const qs = new URLSearchParams();
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  });
  const q = qs.toString();
  if (base.includes("?")) {
    // Plain permalinks: https://site/?rest_route=/b44app/v1
    return base + path + (q ? "&" + q : "");
  }
  return base.replace(/\/$/, "") + path + (q ? "?" + q : "");
}

async function refreshNonce() {
  try {
    const res = await fetch(`${cfg().ajaxUrl}?action=rest-nonce`, { credentials: "same-origin" });
    if (!res.ok) return false;
    const nonce = (await res.text()).trim();
    if (!nonce || nonce === "0") return false;
    window.B44_CONFIG.nonce = nonce;
    return true;
  } catch {
    return false;
  }
}

function makeError(status, data, fallback) {
  const message = (data && (data.error || data.message)) || fallback || `Request failed (${status})`;
  const err = new Error(message);
  err.status = status;
  err.response = { status, data: data && typeof data === "object" ? data : { error: message } };
  return err;
}

async function request(method, path, { body, query, form, retried } = {}) {
  const headers = { "X-WP-Nonce": cfg().nonce || "" };
  let payload;
  if (form) {
    payload = form; // FormData: the browser sets the multipart boundary
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, credentials: "same-origin" });
  } catch {
    throw makeError(0, null, "Network error. Please check your connection and try again.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    // Expired REST nonce (tab left open for a long time): fetch a new one and retry once.
    if (res.status === 403 && !retried && data?.code === "rest_cookie_invalid_nonce" && (await refreshNonce())) {
      return request(method, path, { body, query, form, retried: true });
    }
    throw makeError(res.status, data);
  }
  return data;
}

const compare = (a, b) => {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  return a < b ? -1 : 1;
};

function sortItems(items, sort) {
  if (!sort || typeof sort !== "string") return items;
  const desc = sort.startsWith("-");
  const key = desc ? sort.slice(1) : sort;
  return [...items].sort((x, y) => (desc ? -1 : 1) * compare(x[key], y[key]));
}

function matches(item, query) {
  return Object.entries(query || {}).every(([k, v]) => {
    // The server only ever returns the signed-in user's own records.
    if (k === "created_by" || k === "created_by_id") return true;
    if (v && typeof v === "object" && Array.isArray(v.$in)) return v.$in.includes(item[k]);
    return item[k] === v;
  });
}

function entity(name) {
  const base = `/entities/${name}`;
  const list = async (sort, limit) => {
    const res = await request("GET", base);
    let items = sortItems(res.items || [], sort || "-created_date");
    if (limit) items = items.slice(0, limit);
    return items;
  };
  return {
    list,
    filter: async (query = {}, sort, limit) => {
      const res = await request("GET", base);
      let items = sortItems((res.items || []).filter((i) => matches(i, query)), sort || "-created_date");
      if (limit) items = items.slice(0, limit);
      return items;
    },
    get: (id) => request("GET", `${base}/${encodeURIComponent(id)}`),
    create: (data) => request("POST", base, { body: data }),
    update: (id, data) => request("PATCH", `${base}/${encodeURIComponent(id)}`, { body: data }),
    delete: (id) => request("DELETE", `${base}/${encodeURIComponent(id)}`),
  };
}

const unauthorized = () => {
  const err = new Error("Unauthorized");
  err.status = 401;
  err.response = { status: 401, data: { error: "Unauthorized" } };
  return err;
};

export const api = {
  auth: {
    me: async () => {
      const u = cfg().user;
      if (!u) throw unauthorized();
      return { ...u };
    },
    isAuthenticated: async () => !!cfg().user,
    updateMe: async (data) => {
      const updated = await request("PATCH", "/me", { body: data });
      if (cfg().user) Object.assign(cfg().user, updated);
      return updated;
    },
    redirectToLogin: () => window.location.assign(cfg().loginUrl || "/wp-login.php"),
    logout: () => window.location.assign(cfg().logoutUrl || "/wp-login.php?action=logout"),
  },
  entities: {
    AvatarProfile: entity("AvatarProfile"),
    MoodLog: entity("MoodLog"),
  },
  functions: {
    // Resolves to { data } like the original SDK so existing call sites are unchanged.
    invoke: async (name, payload = {}) => ({ data: await request("POST", `/fn/${name}`, { body: payload }) }),
  },
  uploads: {
    add: (file, fileType = "image") => {
      const form = new FormData();
      form.append("file", file, file.name || "upload.jpg");
      form.append("file_type", fileType);
      return request("POST", "/upload", { form });
    },
    remove: (id) => request("DELETE", `/upload/${encodeURIComponent(id)}`),
  },
  config: () => cfg(),
};
