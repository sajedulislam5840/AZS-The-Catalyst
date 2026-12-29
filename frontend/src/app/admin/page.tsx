"use client";
import { signOut } from "@/lib/api";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  LogOut,
  Megaphone,
  RefreshCw,
  Atom,
  Users,
  Video,
  Wallet,
  Menu,
  PanelLeft,
  Search,
  Bell,
  X,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";
import api from "@/lib/api";
import "./admin.css";
import SiteFooter from "@/components/SiteFooter";
import LecturesTab from "@/components/admin/LecturesTab";
import MaterialsTab from "@/components/admin/MaterialsTab";
import NoticesTab from "@/components/admin/NoticesTab";
import OverviewTab from "@/components/admin/OverviewTab";
import PaymentsTab from "@/components/admin/PaymentsTab";
import StudentDrawer from "@/components/admin/StudentDrawer";
import StudentsTab, { type Filter } from "@/components/admin/StudentsTab";
import { errorText, httpStatus } from "@/components/admin/format";
import type { Lecture, MaterialRow, NoticeRow, Overview, Student } from "@/components/admin/types";
import { AdminUiProvider, Spinner } from "@/components/admin/ui";

type Tab = "overview" | "students" | "payments" | "lectures" | "materials" | "notices";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: "students", label: "Students", icon: <Users className="h-4 w-4" /> },
  { id: "payments", label: "Payments", icon: <Wallet className="h-4 w-4" /> },
  { id: "lectures", label: "Lectures", icon: <Video className="h-4 w-4" /> },
  { id: "materials", label: "Sheets", icon: <FileText className="h-4 w-4" /> },
  { id: "notices", label: "Notices", icon: <Megaphone className="h-4 w-4" /> },
];

/** Loads one admin list. The server is the real gatekeeper: 401 means sign in again, 403 means not an admin. */
function useAdminData<T>(path: string, enabled: boolean, onAuthFail: (status: number) => void) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get<T>(path);
      setData(res.data);
      setError(null);
    } catch (err) {
      const status = httpStatus(err);
      if (status === 401 || status === 403) onAuthFail(status);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [path, onAuthFail]);

  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [enabled, load]);

  const retry = useCallback(() => {
    setLoading(true);
    void load();
  }, [load]);

  return { data, loading, error, reload: load, retry };
}

export default function AdminPage() {
  return (
    <AdminUiProvider>
      <AdminShell />
    </AdminUiProvider>
  );
}

function AdminShell() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Bumped when a renewal or undo happens, so the Payments tab shows it the next time it opens.
  const [compact, setCompact] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [paymentsKey, setPaymentsKey] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem("azs_session");
    if (!token) {
      router.replace("/login");
      return;
    }
    const role = (localStorage.getItem("user_role") || "").toUpperCase();
    const mail = (localStorage.getItem("user_email") || "").toLowerCase();
    // Only a convenience: the API checks admin rights on every request regardless of this.
    if (role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(mail);
    setReady(true);
  }, [router]);

  const onAuthFail = useCallback(
    (status: number) => {
      if (status === 401) {
        localStorage.clear();
        router.replace("/login");
      } else {
        router.replace("/dashboard");
      }
    },
    [router],
  );

  const overview = useAdminData<Overview>("/api/v1/admin/overview", ready, onAuthFail);
  const students = useAdminData<Student[]>("/api/v1/admin/students", ready, onAuthFail);
  const lectures = useAdminData<Lecture[]>("/api/v1/admin/lectures", ready, onAuthFail);
  const materials = useAdminData<MaterialRow[]>("/api/v1/admin/materials", ready, onAuthFail);
  const notices = useAdminData<NoticeRow[]>("/api/v1/admin/notices", ready, onAuthFail);

  const studentsChanged = useCallback(() => {
    void overview.reload();
    void students.reload();
    setPaymentsKey((k) => k + 1);
  }, [overview, students]);

  const refreshAll = async () => {
    setRefreshing(true);
    await Promise.allSettled([
      overview.reload(),
      students.reload(),
      lectures.reload(),
      materials.reload(),
      notices.reload(),
    ]);
    setPaymentsKey((k) => k + 1);
    setRefreshing(false);
  };

  const logout = async () => {
    await signOut();
    router.replace("/login");
  };

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]") && !openId) {
        e.preventDefault();
        search.current?.showModal();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [openId]);

  if (!ready)
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner className="h-6 w-6 text-indigo-600" />
      </div>
    );

  function navigate(id: Tab) {
    menu.current?.close();
    search.current?.close();
    setTab(id);
    setFilter("ALL");
    window.scrollTo(0, 0);
  }
  function attention() {
    navigate("overview");
    requestAnimationFrame(() => document.getElementById("renewals")?.scrollIntoView());
  }
  const due = overview.data?.attention.length ?? 0;
  const term = query.trim().toLowerCase();
  const matches = (students.data ?? [])
    .filter((s) => [s.full_name, s.email, s.batch_no].some((field) => field?.toLowerCase().includes(term)))
    .slice(0, 8);
  const sections = TABS.filter((t) => t.label.toLowerCase().includes(term));
  const sidebar = (
    <>
      <div className="az-brand">
        <Atom size={32} strokeWidth={2.3} />
        <div>
          <b>AZS</b>
          <span>The Catalyst</span>
        </div>
        <button aria-label="Close menu" className="az-mobile az-icon ml-auto" onClick={() => menu.current?.close()}>
          <X />
        </button>
      </div>
      <nav aria-label="Admin sections">
        {TABS.map((t, i) => (
          <React.Fragment key={t.id}>
            {(i === 0 || i === 3) && <p>{i ? "Academics" : "Management"}</p>}
            <button
              title={t.label}
              aria-label={t.label}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => navigate(t.id)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          </React.Fragment>
        ))}
      </nav>
      <button className="az-logout" onClick={logout} title="Log out" aria-label="Log out">
        <LogOut size={18} />
        <span>Log out</span>
      </button>
    </>
  );
  return (
    <div className={"az-admin" + (compact ? " az-compact" : "")}>
      <aside className="az-side az-desktop">{sidebar}</aside>
      <dialog
        aria-label="Navigation"
        className="az-drawer"
        ref={menu}
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div className="az-side">{sidebar}</div>
      </dialog>
      <dialog
        ref={search}
        aria-label="Search admin"
        className="az-search"
        onClose={() => setQuery("")}
        onClick={(e) => {
          if (e.target === e.currentTarget) search.current?.close();
        }}
      >
        <div>
          <div className="az-search-field">
            <Search size={19} />
            <input
              aria-label="Find students or sections"
              placeholder="Search students or sections"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button aria-label="Close search" className="az-icon" onClick={() => search.current?.close()}>
              <X />
            </button>
          </div>
          {sections.map((t) => (
            <button key={t.id} onClick={() => navigate(t.id)}>
              {t.icon} {t.label}
              <ArrowUpRight size={16} className="ml-auto" />
            </button>
          ))}
          {term &&
            matches.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  search.current?.close();
                  setOpenId(s.id);
                }}
              >
                <Users size={17} />
                <span className="truncate">
                  {s.full_name}
                  <small className="block truncate">{s.email}</small>
                </span>
              </button>
            ))}
          {term && !matches.length && !sections.length && <p className="p-5 text-sm">No matches found.</p>}
        </div>
      </dialog>
      <div className="az-work">
        <header className="az-top">
          <button
            type="button"
            className="az-icon az-mobile"
            aria-label="Open menu"
            onClick={() => menu.current?.showModal()}
          >
            <Menu />
          </button>
          <button
            className="az-icon az-desktop"
            aria-label="Toggle sidebar"
            aria-expanded={!compact}
            onClick={() => setCompact(!compact)}
          >
            <PanelLeft />
          </button>
          <strong className="az-mobile">AZS</strong>
          <button className="az-find" aria-label="Search students and sections" onClick={() => search.current?.showModal()}>
            <Search size={17} />
            <span>Search students or sections</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="az-tools">
            <button
              className="az-icon"
              onClick={refreshAll}
              disabled={refreshing}
              aria-label="Refresh everything"
              title="Refresh everything"
            >
              <RefreshCw className={refreshing ? "animate-spin" : ""} />
            </button>
            <button
              className="az-icon relative"
              onClick={attention}
              disabled={!overview.data}
              aria-label="View students needing attention"
              title={due + " students need attention"}
            >
              <Bell />
              {due > 0 && <i />}
            </button>
            <div className="az-account" title={email}>
              <b>{email.slice(0, 2).toUpperCase()}</b>
              <div>
                Administrator<small>{email}</small>
              </div>
            </div>
          </div>
        </header>
        <main className="az-content" data-section={tab}>
          <div className="az-heading">
            <h1>{tab === "overview" ? "Dashboard" : TABS.find((t) => t.id === tab)?.label}</h1>
            <span>
              <CalendarDays size={16} />
              {new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            </span>
          </div>
          {tab === "overview" && (
            <OverviewTab
              data={overview.data}
              students={students.data}
              loading={overview.loading}
              error={overview.error}
              onRetry={overview.retry}
              onOpenStudent={setOpenId}
              onFilter={(f) => {
                setFilter(f);
                setTab("students");
                window.scrollTo(0, 0);
              }}
              onTab={navigate}
            />
          )}
          {tab === "students" && (
            <StudentsTab
              students={students.data ?? []}
              loading={students.loading}
              error={students.error}
              filter={filter}
              onFilter={setFilter}
              onOpen={setOpenId}
              onChanged={studentsChanged}
              onRetry={students.retry}
            />
          )}
          {tab === "payments" && <PaymentsTab key={paymentsKey} onOpenStudent={setOpenId} />}
          {tab === "lectures" && (
            <LecturesTab
              lectures={lectures.data ?? []}
              loading={lectures.loading}
              error={lectures.error}
              onChanged={() => {
                void lectures.reload();
                void overview.reload();
              }}
              onRetry={lectures.retry}
            />
          )}
          {tab === "materials" && (
            <MaterialsTab
              materials={materials.data ?? []}
              loading={materials.loading}
              error={materials.error}
              onChanged={() => {
                void materials.reload();
                void overview.reload();
              }}
              onRetry={materials.retry}
            />
          )}
          {tab === "notices" && (
            <NoticesTab
              notices={notices.data ?? []}
              loading={notices.loading}
              error={notices.error}
              onChanged={() => void notices.reload()}
              onRetry={notices.retry}
            />
          )}
        </main>

        <StudentDrawer
          key={openId ?? "none"}
          studentId={openId}
          onClose={() => setOpenId(null)}
          onChanged={studentsChanged}
        />
        <SiteFooter />
      </div>
    </div>
  );
}
