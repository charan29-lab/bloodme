import React, { useState, useEffect } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import { Menu, Siren, Bell } from "lucide-react";
import { Context, Explore, useApp } from "./context/state";
import { db, check } from "./services/supabase";
import { live } from "./services/requestService";
import { demo } from "./services/demoService";
import { cities } from "./utils/distance";
import { Home, About, Finder } from "./pages/Find";
import { Request, Track, Dashboard, Donate } from "./pages/Care";
const links = {
  "/": "Home",
  "/find-blood": "Find Blood",
  "/blood-banks": "Blood Banks",
  "/donate": "Become a Donor",
  "/about": "About",
};
const logo = (
  <Link className="logo" to="/">
    <img src="/favicon.svg" alt="" />
    <span>
      BLOOD <b>ME</b>
    </span>
  </Link>
);
export default function App() {
  let [sandbox, setSandbox] = useState(!db || !!sessionStorage.demo),
    [real, setReal] = useState(null),
    [identity, setIdentity] = useState(sessionStorage.demo),
    [data, setData] = useState({}),
    [place, setPlace] = useState({ city: "Guntur", p: cities.Guntur }),
    [group, setGroup] = useState("O+"),
    [msg, setMsg] = useState(""),
    [open, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(!db),
    [loaded, setLoaded] = useState(false);
  let user = sandbox ? (identity ? { id: identity } : null) : real,
    service = sandbox ? demo : live,
    nav = useNavigate(),
    { pathname } = useLocation();
  function toast(s) {
    setMsg(String(s));
  }
  useEffect(() => {
    let t = setTimeout(() => setMsg(""), 4400);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
    document.title =
      (links[pathname] || "Emergency blood assistance") + " | BLOOD ME";
  }, [pathname]);
  useEffect(() => {
    if (db) {
      let {
        data: { subscription },
      } = db.auth.onAuthStateChange((event, u) => {
        setReal(u?.user);
        setReady(true);
        if (event === "PASSWORD_RECOVERY") nav("/reset");
      });
      return () => subscription.unsubscribe();
    }
  }, []);
  useEffect(() => {
    let active = true,
      version = 0;
    setLoaded(false);
    setData({});
    async function refresh() {
      let n = ++version;
      try {
        let next = await service.load(user);
        if (active && n === version) {
          setData(next);
          setLoaded(true);
        }
      } catch (e) {
        if (active) {
          toast(e.message);
          setLoaded(true);
        }
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    let ch =
      !sandbox &&
      user &&
      db
        .channel("blood")
        .on("postgres_changes", { event: "*", schema: "public" }, refresh)
        .subscribe();
    let t = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(t);
      window.removeEventListener("storage", refresh);
      if (ch) db.removeChannel(ch);
    };
  }, [sandbox, user?.id]);
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }
  function save(type, x, done) {
    run(async () => {
      let id = await service.save(type, x, user);
      setData(await service.load(user));
      done?.(id);
    });
  }
  function explore(role) {
    let id = role === "patient" ? "patient" : "Guntur6";
    sessionStorage.demo = id;
    setIdentity(id);
    setSandbox(true);
    setData({});
    if (!sandbox) setPlace({ city: "Guntur", p: cities.Guntur });
    nav(
      ["/request-blood", "/donate"].includes(pathname)
        ? pathname
        : role === "patient"
          ? "/find-blood"
          : "/donor/dashboard",
    );
  }
  function logout() {
    run(async () => {
      if (db && real) await check(db.auth.signOut());
      sessionStorage.removeItem("demo");
      setIdentity(null);
      setSandbox(!db);
      setPlace({ city: "Guntur", p: cities.Guntur });
      setData({});
      nav("/");
    });
  }
  let notes = (data.notifications || []).filter((n) => n.user_id === user?.id),
    mine = (data.requests || []).filter((r) => r.requester_id === user?.id),
    donor = data.donors?.find((d) => d.user_id === user?.id);
  function protect(page) {
    return !ready || (user && !loaded) ? (
      <main>Loading…</main>
    ) : user ? (
      page
    ) : (
      <Auth />
    );
  }
  return (
    <Context.Provider
      value={{
        user,
        donor,
        data,
        service,
        place,
        setPlace,
        group,
        setGroup,
        toast,
        run,
        save,
        busy,
        sandbox,
        explore,
        nav,
      }}
    >
      <header>
        <div className="wrap">
          {logo}
          <nav className={open ? "open" : ""}>
            {Object.entries(links).map(([to, label]) => (
              <NavLink key={to} to={to}>
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            className="menu"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
          <div className="actions">
            {user ? (
              <>
                <Link
                  aria-label="Notifications and requests"
                  to="/inbox"
                  className="row"
                >
                  <Bell /> {notes.filter((n) => !n.is_read).length}
                </Link>
                <Link to="/donor/dashboard">Dashboard</Link>
                <button onClick={logout}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login">Login</Link>
                <Link className="btn" to="/register">
                  Register
                </Link>
              </>
            )}
            <Link className="btn primary" to="/request-blood">
              <Siren />
              Emergency
            </Link>
          </div>
        </div>
      </header>
      {sandbox && (
        <div className="text-center text-xs py-1 bg-amber-50 text-amber-900">
          Demo Mode · Use fictional details only
        </div>
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/about"
          element={
            <main>
              <About />
            </main>
          }
        />
        <Route path="/find-blood" element={<Finder key="find" />} />
        <Route path="/blood-banks" element={<Finder key="banks" directory />} />
        <Route path="/donate" element={protect(<Donate />)} />
        <Route path="/donor/dashboard" element={protect(<Dashboard />)} />
        <Route path="/request-blood" element={protect(<Request />)} />
        <Route path="/request/:id" element={protect(<Track />)} />
        <Route
          path="/inbox"
          element={protect(
            <main>
              <h1>Notifications</h1>
              <button onClick={() => save("read")}>Mark all read</button>
              {!notes.length && <p>No notifications yet.</p>}
              {notes.map((n) => (
                <div className="panel" key={n.id}>
                  {!n.is_read && <b>New · </b>}
                  <Link
                    to={
                      mine.some((r) => r.id === n.request_id)
                        ? "/request/" + n.request_id
                        : "/donor/dashboard"
                    }
                  >
                    {n.title}
                  </Link>
                </div>
              ))}
              <h2>My requests</h2>
              {mine.map((r) => (
                <Link className="btn" key={r.id} to={"/request/" + r.id}>
                  {r.hospital_name} · {r.status}
                </Link>
              ))}
            </main>,
          )}
        />
        {["login", "register", "forgot-password", "reset"].map((path) => (
          <Route
            key={path}
            path={"/" + path}
            element={<Auth key={path} mode={path} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <footer>
        <div className="wrap">
          {logo}
          <p>Every Drop Matters. Every Second Counts.</p>
          <div className="row">
            {Object.entries(links).map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
            {sandbox && (
              <button
                onClick={() =>
                  confirm("Reset all demo data across tabs?") &&
                  save("reset", {}, () => {
                    toast("Demo reset");
                    nav("/");
                  })
                }
              >
                Reset demo data
              </button>
            )}
          </div>
          <p>
            Independent demonstration platform. For emergencies contact local
            emergency services directly.
          </p>
        </div>
      </footer>
      {(busy || msg) && (
        <div role="status" className="toast">
          {busy ? "Working…" : msg}
        </div>
      )}
    </Context.Provider>
  );
}
function Auth({ mode = "login" }) {
  let { run, toast, nav, busy } = useApp(),
    path = useLocation().pathname;
  let register = mode === "register",
    reset = mode === "reset",
    forgot = mode === "forgot-password";
  async function submit(e) {
    e.preventDefault();
    let { email, password, role } = Object.fromEntries(new FormData(e.target));
    run(async () => {
      if (forgot) {
        await check(
          db.auth.resetPasswordForEmail(email, {
            redirectTo: location.origin + "/reset",
          }),
        );
        return toast("Check your inbox for reset instructions");
      }
      if (reset) {
        await check(db.auth.updateUser({ password }));
        return nav("/");
      }
      let a = await check(
        register
          ? db.auth.signUp({ email, password, options: { data: { role } } })
          : db.auth.signInWithPassword({ email, password }),
      );
      if (!a.session) return toast("Check email to confirm your account");
      sessionStorage.removeItem("demo");
      location.assign(
        path === "/login" || register
          ? a.user.user_metadata.role === "donor"
            ? "/donor/dashboard"
            : "/inbox"
          : path,
      );
    });
  }
  return (
    <main style={{ maxWidth: 560 }}>
      <h1>
        {register
          ? "Register"
          : forgot
            ? "Forgot password"
            : reset
              ? "Set password"
              : "Login"}
      </h1>
      {db ? (
        <form className="panel grid gap-4" onSubmit={submit}>
          {!reset && (
            <label>
              Email
              <input name="email" type="email" required />
            </label>
          )}
          {!forgot && (
            <label>
              Password
              <input name="password" required type="password" minLength={8} />
            </label>
          )}
          {register && (
            <label>
              Role
              <select name="role">
                <option>patient</option>
                <option>donor</option>
              </select>
            </label>
          )}
          <button disabled={busy} className="primary">
            Continue
          </button>
          <Link to="/forgot-password">Forgot password?</Link>
        </form>
      ) : (
        <p>
          Account registration and password recovery require Supabase. Choose a
          demonstration session to continue.
        </p>
      )}
      <Explore />
    </main>
  );
}
