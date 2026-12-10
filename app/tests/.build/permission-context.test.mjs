globalThis.__VITE_ENV__={VITE_USE_MOCK:"true",VITE_API_BASE:"http://x/api/v1"};

// tests/rbac/cases/permission-context.test.tsx
import { renderToString } from "react-dom/server";

// src/contexts/PermissionContext.ts
import { createContext, useContext } from "react";
var PermissionContext = createContext({
  permissions: /* @__PURE__ */ new Set(),
  loading: true,
  error: null,
  refresh: () => {
  }
});
function usePermissions() {
  return useContext(PermissionContext);
}
function usePermission(code) {
  const { permissions } = usePermissions();
  return permissions.has(code);
}

// src/contexts/PermissionProvider.tsx
import {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

// src/services/config.ts
var USE_MOCK = globalThis.__VITE_ENV__.VITE_USE_MOCK !== "false";
var API_BASE = globalThis.__VITE_ENV__.VITE_API_BASE || "http://localhost:8080/api";

// src/services/api/client.ts
var tokenStorage = {
  get: () => localStorage.getItem("access_token"),
  set: (token) => localStorage.setItem("access_token", token),
  remove: () => localStorage.removeItem("access_token")
};
var ApiClient = class {
  baseUrl;
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }
  getHeaders() {
    const headers = { "Content-Type": "application/json" };
    const token = tokenStorage.get();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }
  async handleResponse(res) {
    if (res.status === 401) {
      tokenStorage.remove();
      window.location.href = "/login";
      throw new Error("Unauthorized");
    }
    if (!res.ok) throw new Error(`API Error: ${res.status}`);
    const json = await res.json();
    if (json.code === 401) {
      tokenStorage.remove();
      window.location.href = "/login";
      throw new Error(json.message || "\u672A\u767B\u5F55\u6216\u767B\u5F55\u5DF2\u8FC7\u671F");
    }
    if (json.code !== void 0 && json.code !== 200 && json.code !== 0) {
      throw new Error(json.message || "\u8BF7\u6C42\u5931\u8D25");
    }
    return json.data !== void 0 ? json.data : json;
  }
  async get(path, options) {
    const url = new URL(`${this.baseUrl}${path}`);
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== void 0 && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }
    const res = await fetch(url.toString(), { headers: this.getHeaders() });
    return this.handleResponse(res);
  }
  async post(path, body) {
    const isFormData = body instanceof FormData;
    const headers = this.getHeaders();
    if (isFormData) delete headers["Content-Type"];
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : void 0
    });
    return this.handleResponse(res);
  }
  async put(path, body) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "PUT",
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : void 0
    });
    return this.handleResponse(res);
  }
  async delete(path) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "DELETE",
      headers: this.getHeaders()
    });
    return this.handleResponse(res);
  }
};
var apiClient = new ApiClient(API_BASE);

// src/services/permissions-catalog.ts
var BUSINESS_MODULES = ["agent", "provider", "model", "prompt", "knowledge", "tool"];
var PERMISSION_CATALOG = [
  // ---- 业务模块（28 条）----
  { code: "agent:read", name: "Agent\u67E5\u770B", description: "Agent \u5217\u8868/\u8BE6\u60C5/\u7248\u672C\u67E5\u770B" },
  { code: "agent:create", name: "Agent\u521B\u5EFA", description: "\u65B0\u5EFA Agent" },
  { code: "agent:update", name: "Agent\u7F16\u8F91", description: "\u7F16\u8F91 Agent \u914D\u7F6E" },
  { code: "agent:delete", name: "Agent\u5220\u9664", description: "\u5220\u9664 Agent" },
  { code: "agent:publish", name: "Agent\u53D1\u5E03/\u56DE\u6EDA", description: "\u53D1\u5E03\u3001\u4E0B\u7EBF\u3001\u7248\u672C\u56DE\u6EDA" },
  { code: "provider:read", name: "\u4F9B\u5E94\u5546\u67E5\u770B", description: "\u6A21\u578B\u4F9B\u5E94\u5546\u5217\u8868/\u8BE6\u60C5" },
  { code: "provider:create", name: "\u4F9B\u5E94\u5546\u521B\u5EFA", description: "\u65B0\u589E\u4F9B\u5E94\u5546" },
  { code: "provider:update", name: "\u4F9B\u5E94\u5546\u7F16\u8F91", description: "\u7F16\u8F91\u4F9B\u5E94\u5546\u3001\u8FDE\u63A5\u6D4B\u8BD5" },
  { code: "provider:delete", name: "\u4F9B\u5E94\u5546\u5220\u9664", description: "\u5220\u9664\u4F9B\u5E94\u5546" },
  { code: "model:read", name: "\u6A21\u578B\u67E5\u770B", description: "\u6A21\u578B\u5217\u8868/\u8BE6\u60C5" },
  { code: "model:create", name: "\u6A21\u578B\u521B\u5EFA", description: "\u6DFB\u52A0\u6A21\u578B" },
  { code: "model:update", name: "\u6A21\u578B\u7F16\u8F91", description: "\u7F16\u8F91\u6A21\u578B\u914D\u7F6E\u3001\u8BBE\u4E3A\u9ED8\u8BA4" },
  { code: "model:delete", name: "\u6A21\u578B\u5220\u9664", description: "\u5220\u9664\u6A21\u578B" },
  { code: "prompt:read", name: "Prompt\u67E5\u770B", description: "Prompt \u5217\u8868/\u8BE6\u60C5/\u7248\u672C" },
  { code: "prompt:create", name: "Prompt\u521B\u5EFA", description: "\u65B0\u5EFA Prompt" },
  { code: "prompt:update", name: "Prompt\u7F16\u8F91", description: "\u7F16\u8F91 Prompt" },
  { code: "prompt:delete", name: "Prompt\u5220\u9664", description: "\u5220\u9664 Prompt" },
  { code: "prompt:publish", name: "Prompt\u53D1\u5E03/\u56DE\u6EDA", description: "\u53D1\u5E03\u3001\u7248\u672C\u56DE\u6EDA" },
  { code: "knowledge:read", name: "\u77E5\u8BC6\u5E93\u67E5\u770B", description: "\u77E5\u8BC6\u5E93/\u6587\u6863/\u5206\u6BB5\u67E5\u770B\u3001\u68C0\u7D22\u6D4B\u8BD5" },
  { code: "knowledge:create", name: "\u77E5\u8BC6\u5E93\u521B\u5EFA", description: "\u65B0\u5EFA\u77E5\u8BC6\u5E93" },
  { code: "knowledge:update", name: "\u77E5\u8BC6\u5E93\u7F16\u8F91", description: "\u7F16\u8F91\u914D\u7F6E\u3001\u6587\u6863\u4E0A\u4F20/\u91CD\u8BD5/\u91CD\u65B0\u7D22\u5F15" },
  { code: "knowledge:delete", name: "\u77E5\u8BC6\u5E93\u5220\u9664", description: "\u5220\u9664\u77E5\u8BC6\u5E93/\u6587\u6863" },
  { code: "tool:read", name: "\u5DE5\u5177\u67E5\u770B", description: "\u5DE5\u5177\u5217\u8868/\u8BE6\u60C5\u3001\u5DE5\u5177\u6D4B\u8BD5" },
  { code: "tool:create", name: "\u5DE5\u5177\u521B\u5EFA", description: "\u6CE8\u518C\u5DE5\u5177" },
  { code: "tool:update", name: "\u5DE5\u5177\u7F16\u8F91", description: "\u7F16\u8F91\u5DE5\u5177\u3001\u542F\u7528/\u7981\u7528" },
  { code: "tool:delete", name: "\u5DE5\u5177\u5220\u9664", description: "\u5220\u9664\u5DE5\u5177" },
  { code: "conversation:read", name: "\u5BF9\u8BDD\u65E5\u5FD7\u67E5\u770B", description: "\u5BF9\u8BDD\u5217\u8868/\u8BE6\u60C5/\u6807\u6CE8\u67E5\u770B" },
  { code: "analytics:read", name: "\u6570\u636E\u7EDF\u8BA1\u67E5\u770B", description: "\u7528\u91CF/\u8D39\u7528/\u8BC4\u4F30\u62A5\u8868" },
  // ---- 系统模块（23 条）----
  { code: "user:read", name: "\u7528\u6237\u67E5\u770B", description: "\u7528\u6237\u5217\u8868/\u8BE6\u60C5" },
  { code: "user:create", name: "\u7528\u6237\u521B\u5EFA", description: "\u65B0\u5EFA\u7528\u6237" },
  { code: "user:update", name: "\u7528\u6237\u7F16\u8F91", description: '\u7F16\u8F91\u7528\u6237\uFF08\u73B0\u72B6\u65E0"\u91CD\u7F6E\u5BC6\u7801"\u63A5\u53E3\u4E0E\u6309\u94AE\uFF0C\u672C\u671F\u4E0D\u65B0\u589E\uFF09' },
  { code: "user:delete", name: "\u7528\u6237\u5220\u9664", description: "\u5220\u9664\u7528\u6237" },
  { code: "user:assign_roles", name: "\u5206\u914D\u89D2\u8272", description: "\u7ED9\u7528\u6237\u5206\u914D\u89D2\u8272" },
  { code: "role:read", name: "\u89D2\u8272\u67E5\u770B", description: "\u89D2\u8272\u5217\u8868/\u8BE6\u60C5" },
  { code: "role:create", name: "\u89D2\u8272\u521B\u5EFA", description: "\u65B0\u5EFA\u89D2\u8272" },
  { code: "role:update", name: "\u89D2\u8272\u7F16\u8F91", description: "\u7F16\u8F91\u89D2\u8272" },
  { code: "role:delete", name: "\u89D2\u8272\u5220\u9664", description: "\u5220\u9664\u89D2\u8272" },
  { code: "role:assign_permissions", name: "\u5206\u914D\u6743\u9650", description: "\u7ED9\u89D2\u8272\u5206\u914D\u6743\u9650" },
  { code: "permission:read", name: "\u6743\u9650\u67E5\u770B", description: "\u6743\u9650\u5217\u8868" },
  { code: "permission:create", name: "\u6743\u9650\u521B\u5EFA", description: "\u65B0\u5EFA\u6743\u9650" },
  { code: "permission:update", name: "\u6743\u9650\u7F16\u8F91", description: "\u7F16\u8F91\u6743\u9650\uFF08\u7F16\u7801\u4E0D\u53EF\u6539\uFF09" },
  { code: "permission:delete", name: "\u6743\u9650\u5220\u9664", description: "\u5220\u9664\u6743\u9650" },
  { code: "api_key:read", name: "API\u5BC6\u94A5\u67E5\u770B", description: "\u5BC6\u94A5\u5217\u8868\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
  { code: "api_key:create", name: "API\u5BC6\u94A5\u521B\u5EFA", description: "\u540C\u4E0A" },
  { code: "api_key:update", name: "API\u5BC6\u94A5\u7F16\u8F91", description: "\u540C\u4E0A" },
  { code: "api_key:delete", name: "API\u5BC6\u94A5\u5220\u9664", description: "\u540C\u4E0A" },
  { code: "audit:read", name: "\u5BA1\u8BA1\u65E5\u5FD7\u67E5\u770B", description: "\u5BA1\u8BA1\u65E5\u5FD7\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
  { code: "alert:read", name: "\u544A\u8B66\u67E5\u770B", description: "\u544A\u8B66\u89C4\u5219\u5217\u8868\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
  { code: "alert:manage", name: "\u544A\u8B66\u7BA1\u7406", description: "\u65B0\u5EFA/\u7F16\u8F91/\u5220\u9664\u544A\u8B66\u89C4\u5219\uFF08\u7F16\u7801\u9884\u7559\uFF09" },
  { code: "settings:read", name: "\u7CFB\u7EDF\u914D\u7F6E\u67E5\u770B", description: "\u7CFB\u7EDF\u914D\u7F6E\uFF08\u7F16\u7801\u9884\u7559\uFF09" },
  { code: "settings:update", name: "\u7CFB\u7EDF\u914D\u7F6E\u7F16\u8F91", description: "\u7CFB\u7EDF\u914D\u7F6E\uFF08\u7F16\u7801\u9884\u7559\uFF09" }
];
var ALL_PERMISSION_CODES = PERMISSION_CATALOG.map((d) => d.code);
var OPERATOR_PERMISSION_CODES = [
  ...BUSINESS_MODULES.flatMap((m) => [`${m}:read`, `${m}:create`, `${m}:update`]),
  "conversation:read",
  "analytics:read"
];
var VIEWER_PERMISSION_CODES = [
  ...BUSINESS_MODULES.map((m) => `${m}:read`),
  "conversation:read",
  "analytics:read"
];
var ROLE_PERMISSION_SETS = {
  admin: ALL_PERMISSION_CODES,
  operator: OPERATOR_PERMISSION_CODES,
  viewer: VIEWER_PERMISSION_CODES
};

// src/services/mock/permission.ts
function resolveMockRole() {
  const raw = localStorage.getItem("user");
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    const username = (user.username ?? "").toLowerCase();
    if (username === "admin") return "admin";
    if (username === "operator") return "operator";
    if (username === "viewer") return "viewer";
    return null;
  } catch {
    return null;
  }
}
var mockPermissionService = {
  async getMyPermissions() {
    await new Promise((r) => setTimeout(r, 200));
    if (!tokenStorage.get()) {
      throw new Error("\u672A\u767B\u5F55\u6216 token \u5DF2\u8FC7\u671F");
    }
    const role = resolveMockRole();
    return { permissions: role ? [...ROLE_PERMISSION_SETS[role]] : [...ALL_PERMISSION_CODES] };
  }
};

// src/services/api/permission.ts
var apiPermissionService = {
  /** GET /api/v1/users/me/permissions → 当前用户权限编码扁平列表（超管=全目录） */
  async getMyPermissions() {
    return apiClient.get("/users/me/permissions");
  }
};

// src/services/permission.ts
var permissionService = USE_MOCK ? mockPermissionService : apiPermissionService;

// src/contexts/PermissionProvider.tsx
import { jsx } from "react/jsx-runtime";
function PermissionProvider({
  children,
  value: injected
}) {
  const [permissions, setPermissions] = useState(/* @__PURE__ */ new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await permissionService.getMyPermissions();
      setPermissions(new Set(data.permissions));
    } catch (e) {
      setError(e instanceof Error ? e.message : "\u6743\u9650\u52A0\u8F7D\u5931\u8D25");
      setPermissions(/* @__PURE__ */ new Set());
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const computed = useMemo(
    () => ({ permissions, loading, error, refresh: () => void load() }),
    [permissions, loading, error, load]
  );
  return /* @__PURE__ */ jsx(PermissionContext.Provider, { value: injected ?? computed, children });
}

// src/components/Authorized.tsx
import { Fragment, jsx as jsx2 } from "react/jsx-runtime";
function Authorized({ code, children }) {
  const allowed = usePermission(code);
  return allowed ? /* @__PURE__ */ jsx2(Fragment, { children }) : null;
}

// tests/rbac/dom.ts
var NodeStub = class {
  children = [];
  parentNode = null;
  attributes = /* @__PURE__ */ new Map();
  listeners = /* @__PURE__ */ new Map();
  textContent = "";
  _removed = false;
  constructor() {
  }
  addEventListener(type, fn) {
    const arr = this.listeners.get(type) ?? [];
    arr.push(fn);
    this.listeners.set(type, arr);
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  dispatch(type, ev = {}) {
    ;
    (this.listeners.get(type) ?? []).slice().forEach((fn) => fn(ev));
  }
  setAttribute(k, v) {
    if (v === false || v === null) this.attributes.delete(k);
    else this.attributes.set(k, String(v));
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
  }
  set style(_s) {
  }
  get style() {
    return {};
  }
  get classList() {
    const self = this;
    return {
      contains(c) {
        return (self.attributes.get("class") ?? "").split(/\s+/).includes(c);
      },
      add(c) {
        const cls = (self.attributes.get("class") ?? "").split(/\s+/).filter(Boolean);
        if (!cls.includes(c)) cls.push(c);
        self.setAttribute("class", cls.join(" "));
      },
      remove(c) {
        const cls = (self.attributes.get("class") ?? "").split(/\s+/).filter((x) => x !== c);
        self.setAttribute("class", cls.join(" "));
      }
    };
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore(child, _ref) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    child._removed = true;
    const i = this.children.indexOf(child);
    if (i >= 0) this.children.splice(i, 1);
    child.parentNode = null;
    return child;
  }
  get innerHTML() {
    return this.textContent;
  }
};
function allNodes(root) {
  const out = [];
  const walk = (n) => {
    out.push(n);
    for (const c of n.children) walk(c);
  };
  walk(root);
  return out;
}
var DocumentStub = class {
  root = new NodeStub();
  constructor() {
  }
  createElement(_tag) {
    return new NodeStub();
  }
  createTextNode(text) {
    const n = new NodeStub();
    n.textContent = text;
    return n;
  }
  getElementById(id) {
    for (const n of allNodes(this.root)) {
      if (n.attributes.get("id") === id) return n;
    }
    return null;
  }
  querySelector(_sel) {
    return null;
  }
  addEventListener() {
  }
  removeEventListener() {
  }
  get body() {
    return this.root;
  }
  get documentElement() {
    return this.root;
  }
  createComment() {
    return new NodeStub();
  }
  createDocumentFragment() {
    return new NodeStub();
  }
};
var installed = false;
function installDom() {
  const g = globalThis;
  const doc = new DocumentStub();
  g.document = doc;
  g.window = g;
  g.localStorage = makeStorage();
  g.matchMedia = () => ({ matches: false, addEventListener() {
  }, removeEventListener() {
  }, addListener() {
  }, removeListener() {
  }, dispatchEvent() {
    return false;
  } });
  g.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 16);
  g.cancelAnimationFrame = (id) => clearTimeout(id);
  g.requestIdleCallback = (fn) => setTimeout(() => fn({ timeRemaining: () => 0 }), 0);
  g.cancelIdleCallback = (id) => clearTimeout(id);
  g.ResizeObserver = class {
    observe() {
    }
    unobserve() {
    }
    disconnect() {
    }
  };
  g.HTMLElement = class HTMLElement {
    attachShadow() {
      return { body: new NodeStub(), innerHTML: "", getElementById: () => null, querySelector: () => null };
    }
  };
  g.Element = g.HTMLElement;
  g.Node = NodeStub;
  g.SVGElement = class {
  };
  g.getComputedStyle = () => ({ getPropertyValue: () => "" });
  installed = true;
}
function resetDom() {
  const g = globalThis;
  const doc = new DocumentStub();
  g.document = doc;
  g.localStorage = makeStorage();
  installed = false;
  void installDom;
}
function makeStorage() {
  const store = /* @__PURE__ */ new Map();
  return {
    getItem: (k) => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    clear: () => store.clear()
  };
}

// tests/rbac/cases/permission-context.test.tsx
import { jsx as jsx3, jsxs } from "react/jsx-runtime";
function wrap(children, permissions = []) {
  return /* @__PURE__ */ jsx3(PermissionProvider, { value: { permissions: new Set(permissions), loading: false, error: null, refresh: () => {
  } }, children });
}
async function run() {
  installDom();
  const cases = [];
  const check = (name, passed, detail) => cases.push({ name, passed, detail });
  function UsePermissionTest() {
    const { permissions: pset, loading, error } = usePermissions();
    const hasRead = usePermission("agent:read");
    const hasDelete = usePermission("agent:delete");
    return /* @__PURE__ */ jsxs("div", { "data-testid": "hook", children: [
      /* @__PURE__ */ jsx3("span", { "data-v": "perms", children: pset.size }),
      /* @__PURE__ */ jsx3("span", { "data-v": "load", children: String(loading) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "err", children: String(error) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "read", children: String(hasRead) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "del", children: String(hasDelete) })
    ] });
  }
  const html1 = renderToString(wrap(/* @__PURE__ */ jsx3(UsePermissionTest, {}), ["agent:read", "agent:create"]));
  check("usePermissions \u8FD4\u56DE\u96C6\u5408\u5927\u5C0F=2", html1.includes('data-v="perms">2'), html1);
  check("usePermissions loading=false", html1.includes('data-v="load">false'));
  check("usePermissions error=null", html1.includes('data-v="err">null'));
  check('usePermission("agent:read")=true', html1.includes('data-v="read">true'));
  check('usePermission("agent:delete")=false', html1.includes('data-v="del">false'));
  const htmlAllow = renderToString(wrap(/* @__PURE__ */ jsx3(Authorized, { code: "agent:read", children: /* @__PURE__ */ jsx3("span", { "data-id": "allow", children: "YES" }) }), ["agent:read"]));
  check("Authorized \u6709\u6743\u9650 \u2192 \u6E32\u67D3 children", htmlAllow.includes("YES"), htmlAllow);
  const htmlDeny = renderToString(wrap(/* @__PURE__ */ jsx3(Authorized, { code: "agent:delete", children: /* @__PURE__ */ jsx3("span", { "data-id": "deny", children: "NO" }) }), []));
  check("Authorized \u65E0\u6743\u9650 \u2192 \u4E0D\u6E32\u67D3", !htmlDeny.includes("NO"));
  const htmlLoading = renderToString(
    /* @__PURE__ */ jsx3(PermissionProvider, { value: { permissions: /* @__PURE__ */ new Set(), loading: true, error: null, refresh: () => {
    } }, children: /* @__PURE__ */ jsx3(Authorized, { code: "agent:read", children: /* @__PURE__ */ jsx3("span", { "data-id": "loading", children: "X" }) }) })
  );
  check("loading=true \u65F6 Authorized \u4E0D\u6E32\u67D3", !htmlLoading.includes("X"));
  const htmlAuthorizedRead = renderToString(wrap(/* @__PURE__ */ jsx3(Authorized, { code: "agent:read", children: /* @__PURE__ */ jsx3("span", { children: "\u6D4B\u8BD5" }) }), ["agent:read"]));
  check("Authorized(agent:read) \u6709\u6743\u9650 \u2192 \u6E32\u67D3", htmlAuthorizedRead.includes("\u6D4B\u8BD5"));
  const htmlAuthorizedNoRead = renderToString(wrap(/* @__PURE__ */ jsx3(Authorized, { code: "agent:read", children: /* @__PURE__ */ jsx3("span", { children: "\u6D4B\u8BD5" }) }), []));
  check("Authorized(agent:read) \u65E0\u6743\u9650 \u2192 \u4E0D\u6E32\u67D3", !htmlAuthorizedNoRead.includes("\u6D4B\u8BD5"));
  const adminPerms = [
    "agent:read",
    "agent:create",
    "agent:update",
    "agent:delete",
    "agent:publish",
    "provider:read",
    "provider:create",
    "provider:update",
    "provider:delete",
    "model:read",
    "model:create",
    "model:update",
    "model:delete",
    "prompt:read",
    "prompt:create",
    "prompt:update",
    "prompt:delete",
    "prompt:publish",
    "knowledge:read",
    "knowledge:create",
    "knowledge:update",
    "knowledge:delete",
    "tool:read",
    "tool:create",
    "tool:update",
    "tool:delete",
    "conversation:read",
    "analytics:read",
    "user:read",
    "user:create",
    "user:update",
    "user:delete",
    "user:assign_roles",
    "role:read",
    "role:create",
    "role:update",
    "role:delete",
    "role:assign_permissions",
    "permission:read",
    "permission:create",
    "permission:update",
    "permission:delete",
    "api_key:read",
    "api_key:create",
    "api_key:update",
    "api_key:delete",
    "audit:read",
    "alert:read",
    "alert:manage",
    "settings:read",
    "settings:update"
  ];
  function AdminHookTest() {
    const read = usePermission("agent:read");
    const create = usePermission("agent:create");
    const del = usePermission("agent:delete");
    const pub = usePermission("agent:publish");
    const sys = usePermission("user:read");
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx3("span", { "data-v": "r", children: String(read) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "c", children: String(create) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "d", children: String(del) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "p", children: String(pub) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "s", children: String(sys) })
    ] });
  }
  const htmlAdmin = renderToString(wrap(/* @__PURE__ */ jsx3(AdminHookTest, {}), adminPerms));
  check("admin \u5168\u76EE\u5F55\uFF1Aagent:read=true", htmlAdmin.includes('data-v="r">true'));
  check("admin \u5168\u76EE\u5F55\uFF1Aagent:create=true", htmlAdmin.includes('data-v="c">true'));
  check("admin \u5168\u76EE\u5F55\uFF1Aagent:delete=true", htmlAdmin.includes('data-v="d">true'));
  check("admin \u5168\u76EE\u5F55\uFF1Aagent:publish=true", htmlAdmin.includes('data-v="p">true'));
  check("admin \u5168\u76EE\u5F55\uFF1Auser:read=true", htmlAdmin.includes('data-v="s">true'));
  const operatorPerms = [
    "agent:read",
    "agent:create",
    "agent:update",
    "provider:read",
    "provider:create",
    "provider:update",
    "model:read",
    "model:create",
    "model:update",
    "prompt:read",
    "prompt:create",
    "prompt:update",
    "knowledge:read",
    "knowledge:create",
    "knowledge:update",
    "tool:read",
    "tool:create",
    "tool:update",
    "conversation:read",
    "analytics:read"
  ];
  function OperatorHookTest() {
    const read = usePermission("agent:read");
    const create = usePermission("agent:create");
    const del = usePermission("agent:delete");
    const pub = usePermission("agent:publish");
    const sys = usePermission("user:read");
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx3("span", { "data-v": "r", children: String(read) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "c", children: String(create) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "d", children: String(del) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "p", children: String(pub) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "s", children: String(sys) })
    ] });
  }
  const htmlOperator = renderToString(wrap(/* @__PURE__ */ jsx3(OperatorHookTest, {}), operatorPerms));
  check("operator\uFF1Aagent:read=true", htmlOperator.includes('data-v="r">true'));
  check("operator\uFF1Aagent:create=true", htmlOperator.includes('data-v="c">true'));
  check("operator\uFF1Aagent:delete=false", htmlOperator.includes('data-v="d">false'));
  check("operator\uFF1Aagent:publish=false", htmlOperator.includes('data-v="p">false'));
  check("operator\uFF1Auser:read=false", htmlOperator.includes('data-v="s">false'));
  const viewerPerms = [
    "agent:read",
    "provider:read",
    "model:read",
    "prompt:read",
    "knowledge:read",
    "tool:read",
    "conversation:read",
    "analytics:read"
  ];
  function ViewerHookTest() {
    const read = usePermission("agent:read");
    const create = usePermission("agent:create");
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx3("span", { "data-v": "r", children: String(read) }),
      /* @__PURE__ */ jsx3("span", { "data-v": "c", children: String(create) })
    ] });
  }
  const htmlViewer = renderToString(wrap(/* @__PURE__ */ jsx3(ViewerHookTest, {}), viewerPerms));
  check("viewer\uFF1Aagent:read=true", htmlViewer.includes('data-v="r">true'));
  check("viewer\uFF1Aagent:create=false", htmlViewer.includes('data-v="c">false'));
  resetDom();
  return cases;
}
export {
  run
};
