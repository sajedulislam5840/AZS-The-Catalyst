"use client";

import React, { useState } from "react";
import {
  BrainCircuit,
  FileText,
  GraduationCap,
  Hourglass,
  Video,
  Wallet,
  Users,
  ArrowUpRight,
  ChartNoAxesCombined,
  Layers,
  ChevronRight,
  CircleCheck,
} from "lucide-react";
import { STATUS_META, subjectLabel, initials } from "./format";
import type { Filter } from "./StudentsTab";
import type { Overview, SubStatus, Student } from "./types";
import { btnGhost, Card, Skeleton, SectionTitle, StatusPill } from "./ui";

const ORDER: SubStatus[] = ["active", "expiring", "expired", "pending"];

const REASON_TEXT = {
  expiring: (d: number) => (d <= 1 ? "Ends today or tomorrow" : `${d} days left`),
  recently_expired: () => "Expired in the last 2 weeks",
  new_unpaid: () => "New sign-up, not paid yet",
} as const;

interface Props {
  students: Student[] | null;
  data: Overview | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenStudent: (id: string) => void;
  onFilter: (status: Filter) => void;
  onTab: (tab: "lectures" | "materials" | "payments") => void;
}

export default function OverviewTab({ students, data, loading, error, onRetry, onOpenStudent, onFilter, onTab }: Props) {
  if (loading && !data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-40 w-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!data) {
    return (
      <Card className="text-center">
        <p className="text-sm font-semibold text-slate-600">{error || "Could not load the overview."}</p>
        <button type="button" onClick={onRetry} className={`${btnGhost} mt-3`}>
          Try again
        </button>
      </Card>
    );
  }

  const t = data.totals;
  const total = t.students;
  const pct = (n: number) => (total ? Math.round((100 * n) / total) : 0);
  const cash = data.collected_this_month;
  const stats = [
    {
      label: "Total students",
      value: total,
      note: data.new_this_week + " new this week",
      icon: GraduationCap,
      click: () => onFilter("ALL"),
    },
    {
      label: "Paid students",
      value: t.paid_now,
      note: pct(t.paid_now) + "% of all students",
      icon: CircleCheck,
      click: () => onFilter("PAID"),
    },
    {
      label: "Monthly collection",
      value: "৳" + cash.amount.toLocaleString("en-US"),
      note:
        cash.payments +
        " renewals" +
        (cash.amounts_recorded !== cash.payments ? " · " + cash.amounts_recorded + " with amount" : ""),
      icon: Wallet,
      click: () => onTab("payments"),
    },
    {
      label: "Expiring soon",
      value: t.expiring,
      note: "In the next 7 days",
      icon: Hourglass,
      click: () => onFilter("expiring"),
    },
  ];
  return (
    <div className="az-overview">
      {error && (
        <button className={btnGhost} onClick={onRetry}>
          Refresh failed. Try again
        </button>
      )}
      <div className="az-stats">
        {stats.map(({ label, value, note, icon: Icon, click }) => (
          <button key={label} onClick={click}>
            <span>{label}</span>
            <Icon size={20} />
            <b>{value}</b>
            <small>{note}</small>
          </button>
        ))}
      </div>
      <div className="az-shortcuts">
        <button onClick={() => onTab("lectures")}>
          <Video />
          <span>
            Lectures
            <b>
              {data.lectures.published} live · {data.lectures.total - data.lectures.published} hidden
            </b>
            <Subjects counts={data.lectures.by_subject} />
          </span>
          <ArrowUpRight />
        </button>
        <button onClick={() => onTab("materials")}>
          <FileText />
          <span>
            Study sheets
            <b>
              {data.materials.published} live · {data.materials.total - data.materials.published} hidden
            </b>
            <Subjects counts={data.materials.by_subject} />
          </span>
          <ArrowUpRight />
        </button>
        <div>
          <BrainCircuit />
          <span>
            AI tutor<b>{data.ai.messages_7d} questions</b>
            <small>{data.ai.students_7d} students · Last 7 days</small>
          </span>
        </div>
      </div>
      <div className="az-pair">
        <Enrolments students={students} />
        <Card>
          <SectionTitle
            aside={
              <button className="az-link" onClick={() => onFilter("ALL")}>
                View all <ArrowUpRight size={15} />
              </button>
            }
          >
            <Layers />
            Subscriptions
          </SectionTitle>
          <div className="az-distribution">
            <div
              className="az-ring"
              role="group"
              aria-label={ORDER.map((k) => STATUS_META[k].label + " " + t[k]).join(", ")}
              style={{
                background: total
                  ? "conic-gradient(" +
                    ORDER.map(
                      (k, i) =>
                        STATUS_META[k].bar +
                        " " +
                        (100 * ORDER.slice(0, i).reduce((v, key) => v + t[key], 0)) / total +
                        "% " +
                        (100 * ORDER.slice(0, i + 1).reduce((v, key) => v + t[key], 0)) / total +
                        "%",
                    ).join(",") +
                    ")"
                  : "#eef1f6",
              }}
            >
              <button onClick={() => onFilter("DUE")}>
                <b>{t.expired + t.pending}</b>
                <small>Need to pay</small>
              </button>
            </div>
            <div className="az-key">
              {ORDER.map((k) => (
                <button key={k} onClick={() => onFilter(k)}>
                  <i style={{ background: STATUS_META[k].bar }} />
                  {STATUS_META[k].label}
                  <b>{t[k]}</b>
                  <small>{pct(t[k])}%</small>
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
      <div className="az-pair">
        <section className="az-block" id="renewals">
          <SectionTitle
            aside={
              <button className="az-link" onClick={() => onFilter("ALL")}>
                Students <ChevronRight size={16} />
              </button>
            }
          >
            <Users />
            Needs attention
          </SectionTitle>
          {!data.attention.length && <p className="az-empty">No renewals need attention right now.</p>}
          {data.attention.map((a) => (
            <div className="az-renew" key={a.id}>
              <button onClick={() => onOpenStudent(a.id)}>
                <span>{initials(a.full_name)}</span>
                <div>
                  <b>{a.full_name}</b>
                  <small>
                    {a.batch_no} · {REASON_TEXT[a.reason](a.days_left)}
                  </small>
                </div>
              </button>
              <StatusPill status={a.status} small />
              <button className="az-link" onClick={() => onOpenStudent(a.id)}>
                Renew <ChevronRight size={14} />
              </button>
            </div>
          ))}
        </section>
        <Card>
          <SectionTitle aside={<span className="text-xs text-slate-500">{data.batches.length} batches</span>}>
            <GraduationCap />
            By batch
          </SectionTitle>
          {!data.batches.length && <p className="az-empty">Batches appear when students register.</p>}
          {data.batches.map((b) => (
            <div className="az-batch" key={b.batch}>
              <strong>{b.batch}</strong>
              <span>{b.total} students</span>
              <div>
                {(["active", "expired", "pending"] as const).map((k, i) => (
                  <i
                    key={k}
                    style={{
                      width: (100 * [b.paid, b.expired, b.pending][i]) / (b.total || 1) + "%",
                      background: STATUS_META[k].bar,
                    }}
                  />
                ))}
              </div>
              <small>
                {b.paid} paid · {b.expired} expired · {b.pending} not paid
              </small>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

function Enrolments({ students }: { students: Student[] | null }) {
  const [days, setDays] = useState(7);
  const [hover, setHover] = useState<number | null>(null);
  const end = new Date();
  const dates = Array.from(
    { length: days },
    (_, i) => new Date(end.getFullYear(), end.getMonth(), end.getDate() - days + 1 + i),
  );
  const counts = dates.map(() => 0);
  let dated = 0;
  for (const s of students ?? []) {
    if (!s.created_at) continue;
    const stamp = new Date(s.created_at);
    if (Number.isNaN(stamp.valueOf())) continue;
    dated++;
    const i = dates.findIndex((d) => d.toDateString() === stamp.toDateString());
    if (i >= 0) counts[i]++;
  }
  const max = Math.max(4, Math.ceil(Math.max(...counts) / 4) * 4);
  const line = counts.map((n, i) => [(i * 600) / (days - 1), 160 - (160 * n) / max]);
  const path = line
    .map(([x, y], i) =>
      i === 0 ? "M0 " + y : "C" + [(x + line[i - 1][0]) / 2, line[i - 1][1], (x + line[i - 1][0]) / 2, y, x, y].join(" "),
    )
    .join(" ");
  return (
    <Card>
      <SectionTitle
        aside={
          <select
            className="az-range"
            aria-label="Registration period"
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setHover(null);
            }}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        }
      >
        <ChartNoAxesCombined />
        New students
      </SectionTitle>
      {!dated ? (
        <p className="az-empty">
          {!students
            ? "Student data unavailable"
            : students.length
              ? "No registration dates available."
              : "Registrations will appear here."}
        </p>
      ) : (
        <>
          <p className="az-caption">
            {hover === null
              ? counts.reduce((a, b) => a + b, 0) + " registrations"
              : dates[hover].toLocaleDateString("en-GB", { day: "numeric", month: "short" }) +
                " · " +
                counts[hover] +
                " new"}
          </p>
          <div className="az-plot" onMouseLeave={() => setHover(null)}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} style={{ top: i * 25 + "%" }}>
                <span>{max - (i * max) / 4}</span>
              </div>
            ))}
            <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="azFill" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#6254f3" stopOpacity=".25" />
                  <stop offset="1" stopColor="#6254f3" stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path d={path + " L600 160 H0 Z"} fill="url(#azFill)" />
              <path d={path} stroke="#6456ed" strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none" />
            </svg>
            {dates.map((d, i) => (
              <button
                key={i}
                style={{ left: (100 * i) / (days - 1) + "%", width: 100 / (days - 1) + "%" }}
                aria-label={d.toDateString() + ": " + counts[i] + " registrations"}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setHover(i)}
              >
                {(days === 7 || hover === i) && <i style={{ top: line[i][1] / 1.6 + "%" }} />}
                {(days === 7 || [0, 6, 12, 18, 24, 29].includes(i)) && (
                  <span>{days === 7 ? d.toLocaleDateString("en-GB", { weekday: "short" }) : d.getDate()}</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function Subjects({ counts }: { counts: Record<string, number> }) {
  const entries = Object.entries(counts);
  if (!entries.length) return null;
  return (
    <span className="mt-0.5 block text-xs text-slate-500">
      {entries.map(([s, n]) => `${subjectLabel(s)} ${n}`).join(" · ")}
    </span>
  );
}
