"use client";
import Link from "next/link";
import { useState } from "react";
import { Result } from "./ui";
import { EmptyState } from "./presentation";
import { Icon, type IconName } from "./icons";

type Counts = Record<string, number>;
type Daily = {
  date: string;
  views: number;
  impressions: number;
  clicks: number;
  saves: number;
  shares: number;
  websiteClicks: number;
};
type Overview = {
  totals: Counts;
  daily: Daily[];
  events: {
    eventId: string;
    title: string;
    counts: Counts;
    saves: number;
    viewsCount: number;
  }[];
  sources: { source: string | null; views: number; impressions: number }[];
};
const metrics: {
  key: string;
  field: keyof Omit<Daily, "date">;
  label: string;
  icon: IconName;
  color: string;
}[] = [
  {
    key: "VIEW",
    field: "views",
    label: "Views",
    icon: "eye",
    color: "#00a3ff",
  },
  {
    key: "IMPRESSION",
    field: "impressions",
    label: "Impressions",
    icon: "grid",
    color: "#7b90f7",
  },
  {
    key: "CLICK",
    field: "clicks",
    label: "Clicks",
    icon: "arrow",
    color: "#f3bf53",
  },
  {
    key: "SAVE",
    field: "saves",
    label: "Saves",
    icon: "bookmark",
    color: "#50cba4",
  },
  {
    key: "SHARE",
    field: "shares",
    label: "Shares",
    icon: "share",
    color: "#e981bc",
  },
  {
    key: "WEBSITE_CLICK",
    field: "websiteClicks",
    label: "Website clicks",
    icon: "compass",
    color: "#b29cf2",
  },
];
function period(days: number) {
  const to = new Date(),
    from = new Date(to);
  from.setUTCDate(from.getUTCDate() - days + 1);
  from.setUTCHours(0, 0, 0, 0);
  return { from: from.toISOString(), to: to.toISOString() };
}
function Trend({
  rows,
  field,
  from,
  to,
  label,
}: {
  rows: Daily[];
  field: keyof Omit<Daily, "date">;
  from: string;
  to: string;
  label: string;
}) {
  const data = new Map(rows.map((row) => [row.date, row[field]]));
  const points: { date: string; value: number }[] = [];
  for (
    let day = new Date(from.slice(0, 10) + "T12:00:00Z");
    day.toISOString().slice(0, 10) <= to.slice(0, 10);
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const date = day.toISOString().slice(0, 10);
    points.push({ date, value: data.get(date) || 0 });
  }
  const maximum = Math.max(2, ...points.map((p) => p.value));
  const coords = points.map((p, i) => ({
    ...p,
    x: 38 + (i * 684) / Math.max(1, points.length - 1),
    y: 182 - (p.value / maximum) * 146,
  }));
  const polyline = coords.map((p) => p.x + "," + p.y).join(" ");
  return (
    <div className="activity-chart">
      <svg
        viewBox="0 0 746 218"
        role="img"
        aria-label={label + " over the selected period"}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line
              x1="38"
              x2="722"
              y1={182 - f * 146}
              y2={182 - f * 146}
              stroke="currentColor"
              opacity=".1"
            />
            <text x="3" y={186 - f * 146} fill="currentColor" fontSize="11">
              {Math.round(maximum * f)}
            </text>
          </g>
        ))}
        <polygon
          points={"38,182 " + polyline + " 722,182"}
          fill="#00a3ff"
          opacity=".09"
        />
        <polyline
          points={polyline}
          fill="none"
          stroke="#00a3ff"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {coords.map((p) => (
          <circle
            key={p.date}
            cx={p.x}
            cy={p.y}
            r="4"
            fill="#00a3ff"
            tabIndex={0}
          >
            <title>
              {p.date + " · " + p.value + " " + label.toLowerCase()}
            </title>
          </circle>
        ))}
        {[0, Math.floor((coords.length - 1) / 2), coords.length - 1].map(
          (i, n) => (
            <text
              key={n}
              x={coords[i]?.x}
              y="211"
              textAnchor={n === 0 ? "start" : n === 2 ? "end" : "middle"}
              fill="currentColor"
              fontSize="11"
            >
              {new Date(points[i].date + "T12:00:00").toLocaleDateString(
                undefined,
                { month: "short", day: "numeric" },
              )}
            </text>
          ),
        )}
      </svg>
      <details className="chart-data">
        <summary>View daily figures</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>{label}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.date}>
                  <td>{p.date}</td>
                  <td>{p.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
export function Analytics() {
  const [days, setDays] = useState(30),
    [range, setRange] = useState(() => period(30)),
    [metric, setMetric] = useState(metrics[0]),
    [eventId, setEvent] = useState("");
  const params = new URLSearchParams(range);
  return (
    <div className="analytics-space">
      <div className="section-toolbar">
        <h2>Performance</h2>
        <div className="segmented" aria-label="Analytics period">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              aria-pressed={days === d}
              onClick={() => {
                setDays(d);
                setRange(period(d));
              }}
            >
              {d}D
            </button>
          ))}
        </div>
      </div>
      <Result<Overview> path={"/me/analytics/overview?" + params}>
        {(data) => {
          const selected = data.events?.find((e) => e.eventId === eventId);
          return (
            <>
              <div className="metric-grid overview-metrics">
                {metrics.slice(0, 4).map((m) => (
                  <div className="metric" key={m.key}>
                    <span>
                      <Icon name={m.icon} size={15} /> {m.label}
                    </span>
                    <strong>
                      {(data.totals?.[m.key] || 0).toLocaleString()}
                    </strong>
                  </div>
                ))}
              </div>
              <section className="web-panel activity-panel">
                <div className="section-toolbar">
                  <h3>Activity trend</h3>
                  <span className="web-muted">Last {days} days</span>
                </div>
                <div className="segmented metric-selector">
                  {metrics.slice(0, 3).map((m) => (
                    <button
                      key={m.key}
                      aria-pressed={metric.key === m.key}
                      onClick={() => setMetric(m)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <Trend
                  rows={data.daily || []}
                  field={metric.field}
                  label={metric.label}
                  from={range.from}
                  to={range.to}
                />
              </section>
              <div className="analytics-columns">
                <section className="web-panel">
                  <h3>Engagement breakdown</h3>
                  <label className="analytics-event-filter">
                    <span className="sr-only">
                      Event for engagement breakdown
                    </span>
                    <select
                      value={eventId}
                      onChange={(e) => setEvent(e.target.value)}
                    >
                      <option value="">All posts</option>
                      {(data.events || []).map((e) => (
                        <option value={e.eventId} key={e.eventId}>
                          {e.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="engagement-bars">
                    {metrics
                      .filter((m) => m.key !== "IMPRESSION")
                      .map((m) => {
                        const counts = selected?.counts || data.totals || {};
                        const total = metrics
                          .filter((x) => x.key !== "IMPRESSION")
                          .reduce((n, x) => n + (counts[x.key] || 0), 0);
                        const value = counts[m.key] || 0;
                        return (
                          <div key={m.key}>
                            <div>
                              <span>{m.label}</span>
                              <strong>
                                {value.toLocaleString()}{" "}
                                <small>
                                  {total
                                    ? Math.round((value / total) * 100)
                                    : 0}
                                  %
                                </small>
                              </strong>
                            </div>
                            <meter
                              min={0}
                              max={Math.max(total, 1)}
                              value={value}
                              style={{ accentColor: m.color, color: m.color }}
                            >
                              {value}
                            </meter>
                          </div>
                        );
                      })}
                  </div>
                </section>
                <section className="web-panel">
                  <h3>Traffic sources</h3>
                  {data.sources?.length ? (
                    <div className="engagement-bars">
                      {data.sources.map((s) => (
                        <div key={s.source || "unknown"}>
                          <div>
                            <span>
                              {s.source?.replaceAll("_", " ") || "Other"}
                            </span>
                            <strong>
                              {s.views} <small>views</small>
                            </strong>
                          </div>
                          <meter
                            value={s.views}
                            max={Math.max(
                              1,
                              ...data.sources.map((x) => x.views),
                            )}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon="compass" title="No traffic recorded" />
                  )}
                </section>
              </div>
              <section className="web-panel">
                <div className="section-toolbar">
                  <h3>Top events</h3>
                  <span className="web-muted">Views in this period</span>
                </div>
                {data.events?.length ? (
                  [...data.events]
                    .sort(
                      (a, b) => (b.counts?.VIEW || 0) - (a.counts?.VIEW || 0),
                    )
                    .map((e) => (
                      <Link
                        className="web-row"
                        key={e.eventId}
                        href={"/business/event/" + e.eventId}
                      >
                        <span className="tile-icon">
                          <Icon name="calendar" />
                        </span>
                        <span className="row-text">
                          <strong>{e.title}</strong>
                          <small>{e.saves} saved</small>
                        </span>
                        <strong>
                          {(e.counts?.VIEW || 0).toLocaleString()}
                        </strong>
                        <Icon name="arrow" size={16} />
                      </Link>
                    ))
                ) : (
                  <EmptyState
                    icon="chart"
                    title="Your event activity will appear here"
                  />
                )}
              </section>
            </>
          );
        }}
      </Result>
    </div>
  );
}
