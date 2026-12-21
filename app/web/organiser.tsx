"use client";
import Link from "next/link";
import { ActionTile, EmptyState, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Analytics } from "./analytics";
import { OrganiserEvents } from "./organiser-events";
import { api, upload } from "./api";
import { ActionForm, Field, Links, Member, Result } from "./ui";
import type { EventRow, List } from "./events";
import {
  fetchEventTicketing,
  importTemplateToEvent,
  listVenueTemplates,
  saveEventTicketing,
} from "./venue/api";
import {
  TICKET_CATEGORY_OPTIONS,
  type EventSeatingMode,
  type SavedVenueTemplate,
  type TicketTierCategory,
} from "./venue/types";
import { OrganiserVenueDashboard } from "./venue/venue-dashboard";
import { VenueDesignerStudio } from "./venue/venue-designer";
import { MyVenueDesigns } from "./venue/venue-designs";

type Plan = {
  id: string;
  name?: string;
  interval: string;
  account_type?: string;
  currency?: string;
  price_minor?: string;
  priceMinor?: string;
};
type Method = {
  id: string;
  provider: string;
  account_name: string;
  phone_number: string;
  instructions?: string;
};
type Receipt = {
  id: string;
  reference: string;
  status: string;
  plan: { name?: string };
  rejection_reason?: string;
};
type Org = {
  id: string;
  name: string;
  activities: string;
  description: string;
  location: string;
  website?: string;
};
type OrgList = { items: Org[]; activeOrganisationId?: string };
export function Payments({
  platform,
  checkout = false,
}: {
  platform: "organiser" | "findlove";
  checkout?: boolean;
}) {
  const [version, update] = useState(0),
    [methodId, setMethod] = useState(""),
    [account, setAccount] = useState("public"),
    [receiptPreview, setReceiptPreview] = useState<string | null>(null),
    [receiptName, setReceiptName] = useState("");
  const root = platform === "organiser" ? "/organiser" : "/love";
  return (
    <>
      <h2>{checkout ? "Choose a plan" : "Payment history"}</h2>
      {checkout ? (
        <>
          {platform === "findlove" && (
            <label>
              Account type
              <select
                value={account}
                onChange={(e) => setAccount(e.target.value)}
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </label>
          )}
          <Result<List<Plan>>
            path={
              platform === "organiser"
                ? "/organisations/plans"
                : "/installments?active=true&account_type=" + account
            }
          >
            {(plans) => (
              <Result<List<Method>>
                path={"/manual-payments/methods?platform=" + platform}
              >
                {(methods) => {
                  if (!plans.items.length || !methods.items.length)
                    return (
                      <p>
                        No {plans.items.length ? "payment methods" : "plans"}{" "}
                        are available.
                      </p>
                    );
                  const method =
                    methods.items.find((m) => m.id === methodId) ??
                    methods.items[0];
                  return (
                    <ActionForm
                      label="Submit receipt for review"
                      success="Receipt submitted for review."
                      reset
                      submit={async (f) => {
                        const file = f.get("receipt") as File | null;
                        if (!file || !file.size) {
                          throw new Error("Please select your payment receipt image.");
                        }
                        if (file.size > 15 * 1024 * 1024) {
                          throw new Error("Receipt image must be under 15 MB.");
                        }
                        const receipt = await upload(file, "PAYMENT_RECEIPT");
                        await api("/manual-payments", "POST", {
                          platform,
                          [platform === "organiser"
                            ? "organiser_plan_id"
                            : "installment_plan_id"]: f.get("plan"),
                          payment_method_id: method.id,
                          receipt_upload_id: receipt.id,
                        });
                        if (receiptPreview) URL.revokeObjectURL(receiptPreview);
                        setReceiptPreview(null);
                        setReceiptName("");
                        update((v) => v + 1);
                      }}
                    >
                      <label>
                        Plan
                        <select name="plan">
                          {plans.items.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name || p.interval} · {p.currency || "RWF"}{" "}
                              {p.price_minor || p.priceMinor}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Pay with
                        <select
                          value={method.id}
                          onChange={(e) => setMethod(e.target.value)}
                        >
                          {methods.items.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.provider.replaceAll("_", " ")} ·{" "}
                              {m.phone_number}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p className="payment-instruction">
                        Send the plan amount to{" "}
                        <strong>{method.phone_number}</strong>{" "}
                        {method.account_name && "(" + method.account_name + ")"}
                        . {method.instructions}
                      </p>
                      <label className="receipt-picker-label">
                        Payment receipt screenshot
                        <input
                          name="receipt"
                          type="file"
                          accept="image/*,image/jpeg,image/png,image/webp,image/heic"
                          required
                          onChange={(e) => {
                            const file = e.currentTarget.files?.[0];
                            if (receiptPreview) URL.revokeObjectURL(receiptPreview);
                            if (file) {
                              setReceiptPreview(URL.createObjectURL(file));
                              setReceiptName(file.name);
                            } else {
                              setReceiptPreview(null);
                              setReceiptName("");
                            }
                          }}
                        />
                        {receiptPreview && (
                          <div className="receipt-preview-box">
                            <img src={receiptPreview} alt="Receipt preview" />
                            <span>{receiptName || "Selected receipt"}</span>
                          </div>
                        )}
                      </label>
                    </ActionForm>
                  );
                }}
              </Result>
            )}
          </Result>
        </>
      ) : (
        <Link
          href={
            root + (platform === "organiser" ? "/subscribe" : "/membership")
          }
        >
          Choose a plan →
        </Link>
      )}
      <Result<List<Receipt>>
        version={version}
        path={"/manual-payments/mine?platform=" + platform}
      >
        {(r) =>
          r.items.length ? (
            r.items.map((p) => (
              <div className="web-row" key={p.id}>
                <div>
                  <strong>{p.plan?.name || p.reference}</strong>
                  <p>
                    {p.reference} ·{" "}
                    <span className="status-chip">
                      {p.status.replaceAll("_", " ")}
                    </span>
                  </p>
                  {p.rejection_reason}
                </div>
              </div>
            ))
          ) : (
            <EmptyState title="No receipts submitted" icon="wallet" />
          )
        }
      </Result>
    </>
  );
}
function OrganisationForm({
  org,
  application = false,
}: {
  org?: Org;
  application?: boolean;
}) {
  const router = useRouter();
  return (
    <ActionForm
      label={application ? "Submit application" : "Save organisation"}
      submit={async (f) => {
        const body = Object.fromEntries(f);
        if (!body.website) delete body.website;
        await api(
          application
            ? "/organiser-applications"
            : org
              ? "/organisations/" + org.id
              : "/organisations",
          org ? "PATCH" : "POST",
          body,
        );
        router.push(
          application ? "/organiser/subscribe" : "/business/dashboard",
        );
      }}
    >
      {(
        ["name", "description", "activities", "location", "website"] as const
      ).map((k) => (
        <Field
          key={k}
          name={k}
          label={k.charAt(0).toUpperCase() + k.slice(1)}
          type={
            k === "website"
              ? "url"
              : k === "description" || k === "activities"
                ? "textarea"
                : "text"
          }
          required={k !== "website"}
          defaultValue={org?.[k]}
        />
      ))}
    </ActionForm>
  );
}
type DraftTierRow = {
  id?: string;
  name: string;
  category: TicketTierCategory;
  price_minor: string;
  capacity: string;
  per_order_max: string;
  sales_start_at: string;
  sales_end_at: string;
  description: string;
  is_active: boolean;
};

function PublishEvent({ event }: { event?: EventRow }) {
  const [paid, setPaid] = useState(!!event?.is_paid);
  const [seatingMode, setSeatingMode] = useState<EventSeatingMode>("standard");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [openDesignerAfterSave, setOpenDesignerAfterSave] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState<SavedVenueTemplate[]>([]);
  const [tiers, setTiers] = useState<DraftTierRow[]>([
    {
      name: "Early Bird",
      category: "early_bird",
      price_minor: "15000",
      capacity: "100",
      per_order_max: "6",
      sales_start_at: "",
      sales_end_at: "",
      description: "Limited discounted launch tickets",
      is_active: true,
    },
    {
      name: "Regular",
      category: "regular",
      price_minor: event?.price_minor || "25000",
      capacity: "300",
      per_order_max: "10",
      sales_start_at: "",
      sales_end_at: "",
      description: "Standard event admission",
      is_active: true,
    },
  ]);
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    (async () => {
      const [tpls, cfg] = await Promise.all([
        listVenueTemplates().catch(() => []),
        event ? fetchEventTicketing(event.id) : Promise.resolve(null),
      ]);
      if (!alive) return;
      setSavedTemplates(tpls);
      if (cfg) {
        setSeatingMode(cfg.seating_mode || "standard");
        if (cfg.tiers.length) {
          setTiers(
            cfg.tiers.map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category || "regular",
              price_minor: String(t.price_minor || "0"),
              capacity: t.capacity != null ? String(t.capacity) : "",
              per_order_max: String(t.per_order_max || 10),
              sales_start_at: t.sales_start_at ? t.sales_start_at.slice(0, 10) : "",
              sales_end_at: t.sales_end_at ? t.sales_end_at.slice(0, 10) : "",
              description: t.description || "",
              is_active: t.is_active,
            })),
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [event]);

  return (
    <ActionForm
      label={
        openDesignerAfterSave
          ? "Save & Open 2D/3D Venue Designer"
          : event
            ? "Save changes"
            : "Publish event"
      }
      submit={async (f) => {
        if (!(f.get("cover_image") as File)?.size) f.delete("cover_image");
        f.set("status", event?.status || "published");
        if (!f.get("capacity")) f.delete("capacity");
        f.set("time", String(f.get("time")).slice(0, 5));
        const endTimeVal = String(f.get("end_time") || "").trim();
        if (endTimeVal) {
          f.set("end_time", endTimeVal.slice(0, 5));
        } else {
          f.delete("end_time");
        }
        const endDateVal = String(f.get("end_date") || "").trim();
        if (endDateVal) {
          f.set("end_date", endDateVal);
        } else {
          f.delete("end_date");
        }
        f.set("timezone", "Africa/Kigali");
        f.set("currency", "RWF");
        f.set("is_paid", String(paid));
        if (!paid || !f.get("price_minor")) f.delete("price_minor");
        if (!paid) f.delete("booking_url");
        const r = await api<EventRow>(
          event ? "/events/" + event.id : "/events",
          event ? "PATCH" : "POST",
          f,
        );

        // Save Eventis 3-mode ticketing config & categories (Early Bird, VIP, VVIP, etc.)
        const activeTiers = paid
          ? tiers.filter((t) => t.name.trim())
          : [
              {
                name: "Free RSVP",
                category: "regular" as TicketTierCategory,
                price_minor: "0",
                capacity: "",
                per_order_max: "1",
                sales_start_at: "",
                sales_end_at: "",
                description: "Free digital QR ticket",
                is_active: true,
              },
            ];
        if (activeTiers.length > 0) {
          await saveEventTicketing(r.id, {
            mode: "in_app",
            seating_mode: seatingMode,
            rsvp_enabled: !paid,
            currency: "RWF",
            tiers: activeTiers.map((t) => ({
              ...(t.id ? { id: t.id } : {}),
              name: t.name.trim(),
              category: t.category,
              description: t.description.trim() || null,
              price_minor: String(Math.max(0, Math.trunc(Number(t.price_minor) || 0))),
              currency: "RWF",
              capacity: t.capacity.trim() ? Math.max(1, Math.trunc(Number(t.capacity))) : null,
              per_order_max: Math.max(1, Math.trunc(Number(t.per_order_max) || 10)),
              is_active: t.is_active,
              sales_start_at: t.sales_start_at ? new Date(t.sales_start_at + "T00:00:00Z").toISOString() : null,
              sales_end_at: t.sales_end_at ? new Date(t.sales_end_at + "T23:59:59Z").toISOString() : null,
            })),
          }).catch(() => {});
        }

        if (seatingMode !== "standard" && selectedTemplateId) {
          await importTemplateToEvent(r.id, selectedTemplateId).catch(() => {});
        }

        if (openDesignerAfterSave || (seatingMode !== "standard" && !selectedTemplateId && !event)) {
          router.push("/business/venue-builder/" + r.id);
        } else {
          router.push("/event/" + r.id);
        }
      }}
    >
      <Field name="title" label="Event title" defaultValue={event?.title} />
      <Field
        name="description"
        type="textarea"
        label="Description"
        defaultValue={event?.description}
      />
      <label>
        Category
        <select name="category" defaultValue={event?.category}>
          {[
            "Music",
            "Sports",
            "Business",
            "Food",
            "Tech",
            "Art",
            "Nightlife",
            "Community",
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <Field name="location" label="Venue" defaultValue={event?.location} />
      <div className="schedule-grid">
        <Field
          name="start_date"
          label="Event date"
          type="date"
          defaultValue={event?.start_date?.slice(0, 10)}
        />
        <Field
          name="time"
          label="Start time"
          type="time"
          defaultValue={event?.time?.slice(0, 5)}
        />
        <Field
          name="end_date"
          label="End date (optional)"
          type="date"
          required={false}
          defaultValue={event?.end_date?.slice(0, 10) || ""}
        />
        <Field
          name="end_time"
          label="Expected end time (optional)"
          type="time"
          required={false}
          defaultValue={event?.end_time?.slice(0, 5) || ""}
        />
      </div>
      <Field name="capacity" label="Capacity" type="number" required={false} />

      {/* 3-Mode Eventis Ticketing & Venue Designer Integration */}
      <label>
        Ticketing & Seating Mode
        <select
          value={seatingMode}
          onChange={(e) => setSeatingMode(e.target.value as EventSeatingMode)}
        >
          <option value="standard">Standard ticketing (no assigned seats)</option>
          <option value="reserved">Reserved seating & tables (2D / 3D Venue Map)</option>
          <option value="mixed">Mixed ticketing (reserved seating + general admission)</option>
        </select>
      </label>

      {seatingMode !== "standard" && (
        <div
          style={{
            padding: 12,
            borderRadius: 12,
            background: "rgba(245, 184, 46, 0.08)",
            border: "1px solid rgba(245, 184, 46, 0.3)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <strong style={{ fontSize: 13, color: "#fde68a" }}>2D & 3D Venue Layout Setup</strong>
          <label>
            Choose an existing venue template (optional)
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
            >
              <option value="">Create a new design in 2D / 3D Venue Studio</option>
              {savedTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.category} · {tpl.total_capacity} seats)
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={openDesignerAfterSave}
              onChange={(e) => setOpenDesignerAfterSave(e.target.checked)}
            />
            Open 2D / 3D Venue Designer immediately after saving
          </label>
          {event && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={"/business/venue-builder/" + event.id} className="web-cta" style={{ padding: "6px 12px", fontSize: 12 }}>
                Open 2D / 3D Venue Designer
              </Link>
              <Link href={"/business/venue-dashboard/" + event.id} className="web-button" style={{ padding: "6px 12px", fontSize: 12 }}>
                Live Venue Dashboard
              </Link>
            </div>
          )}
        </div>
      )}

      <label>
        Admission
        <select
          value={paid ? "paid" : "free"}
          onChange={(e) => setPaid(e.target.value === "paid")}
        >
          <option value="free">Free</option>
          <option value="paid">Paid</option>
        </select>
      </label>

      {paid && (
        <>
          <Field
            name="price_minor"
            label="Starting price in RWF (optional)"
            type="number"
            required={false}
            defaultValue={event?.price_minor}
          />
          <Field
            name="booking_url"
            label="External ticket URL (optional — leave blank for built-in Eventis checkout)"
            type="url"
            required={false}
            defaultValue={event?.booking_url}
          />

          {/* Ticket Categories & Pricing Builder */}
          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 13 }}>Ticket Categories & Pricing</strong>
              <button
                type="button"
                className="web-button"
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() =>
                  setTiers((prev) => [
                    ...prev,
                    {
                      name: "VIP",
                      category: "vip",
                      price_minor: "50000",
                      capacity: "50",
                      per_order_max: "6",
                      sales_start_at: "",
                      sales_end_at: "",
                      description: "",
                      is_active: true,
                    },
                  ])
                }
              >
                + Add Category
              </button>
            </div>
            {tiers.map((tier, idx) => (
              <div
                key={idx}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: 8,
                }}
              >
                <input
                  placeholder="Tier name (e.g. Early Bird)"
                  value={tier.name}
                  onChange={(e) =>
                    setTiers((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                  }
                />
                <select
                  value={tier.category}
                  onChange={(e) =>
                    setTiers((p) =>
                      p.map((x, i) => (i === idx ? { ...x, category: e.target.value as TicketTierCategory } : x)),
                    )
                  }
                >
                  {TICKET_CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Price (RWF)"
                  value={tier.price_minor}
                  onChange={(e) =>
                    setTiers((p) => p.map((x, i) => (i === idx ? { ...x, price_minor: e.target.value } : x)))
                  }
                />
                <input
                  type="number"
                  placeholder="Quantity"
                  value={tier.capacity}
                  onChange={(e) =>
                    setTiers((p) => p.map((x, i) => (i === idx ? { ...x, capacity: e.target.value } : x)))
                  }
                />
                <input
                  type="date"
                  title="Sales start date"
                  value={tier.sales_start_at}
                  onChange={(e) =>
                    setTiers((p) => p.map((x, i) => (i === idx ? { ...x, sales_start_at: e.target.value } : x)))
                  }
                />
                <input
                  type="date"
                  title="Sales end date"
                  value={tier.sales_end_at}
                  onChange={(e) =>
                    setTiers((p) => p.map((x, i) => (i === idx ? { ...x, sales_end_at: e.target.value } : x)))
                  }
                />
                {tiers.length > 1 && (
                  <button
                    type="button"
                    className="web-button"
                    style={{ fontSize: 12, color: "#f87171" }}
                    onClick={() => setTiers((p) => p.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <Field
        name="cover_image"
        label="Cover image"
        type="file"
        accept="image/*"
        required={!event}
      />
    </ActionForm>
  );
}
const orgNav: [string, string][] = [
  ["Overview", "/organiser"],
  ["My events", "/business/events"],
  ["Venue designs", "/business/venue-designs"],
  ["2D / 3D Studio", "/business/venue-builder"],
  ["My stories", "/business/stories"],
  ["Create", "/business/create"],
  ["Organisation", "/business/organisation"],
  ["Subscriptions", "/organiser/subscribe"],
  ["Payments", "/organiser/payments"],
  ["Insights", "/business/insights"],
  ["Verification", "/business/verification"],
];
export function Organiser({
  section = "",
  id,
}: {
  section?: string;
  id?: string;
}) {
  const titles: Record<string, string> = {
    organisation: "Organisation details",
    "edit-organisation": "Organisation details",
    verification: "Business verification",
    events: "My events",
    stories: "My stories",
  };
  const overview = !section || section === "dashboard";
  const active = overview
    ? "/organiser"
    : section.startsWith("create")
      ? "/business/create"
      : section === "event" || section === "venue-dashboard"
        ? "/business/events"
        : section === "venue-designs"
          ? "/business/venue-designs"
          : section === "venue-builder"
            ? "/business/venue-builder"
            : undefined;
  return (
    <div>
      <PageIntro title="Organiser portal" />
      <Member>
        <div className="workspace-split">
          <Links items={orgNav} side active={active} />
          <section
            className={
              "web-panel workspace-panel" +
              (overview || section === "insights" ? " dashboard-panel" : "")
            }
          >
            {titles[section] && <h2>{titles[section]}</h2>}
            {section === "subscribe" || section === "payments" ? (
              <Payments
                platform="organiser"
                checkout={section === "subscribe"}
              />
            ) : section === "application" || section === "register" ? (
              <>
                <h2>Organiser application</h2>
                <OrganisationForm application />
              </>
            ) : section === "verification" ? (
              <Result<OrgList> path="/me/organisations">
                {(orgs) => {
                  const org =
                    orgs.items.find(
                      (o) => o.id === orgs.activeOrganisationId,
                    ) || orgs.items[0];
                  if (!org)
                    return (
                      <Link href="/organiser/setup">
                        Set up your organisation
                      </Link>
                    );
                  const path =
                    "/organisations/" + org.id + "/business-verification";
                  return (
                    <>
                      <Result<{ status?: string } | null> path={path}>
                        {(r) => (
                          <p>
                            {r?.status ||
                              "Verification has not been submitted."}
                          </p>
                        )}
                      </Result>
                      <ActionForm
                        label="Submit verification"
                        success="Verification submitted."
                        submit={async (f) => {
                          const file = f.get("file") as File;
                          f.delete("file");
                          await api(path, "POST", {
                            ...Object.fromEntries(f),
                            documentKey: (
                              await upload(file, "VERIFICATION_DOC")
                            ).key,
                          });
                        }}
                      >
                        {[
                          "legalName",
                          "registrationNumber",
                          "taxId",
                          "representativeName",
                          "paymentWebsite",
                        ].map((k) => (
                          <Field
                            key={k}
                            name={k}
                            label={k.replace(/([a-z])([A-Z])/g, "$1 $2")}
                          />
                        ))}
                        <Field
                          label="Registration document"
                          name="file"
                          type="file"
                        />
                      </ActionForm>
                    </>
                  );
                }}
              </Result>
            ) : section === "stories" ? (
              <Result<
                { id: string; caption: string; views_count: number }[]
              > path="/statuses/me">
                {(rows) =>
                  rows.length ? (
                    rows.map((story) => (
                      <article className="web-panel" key={story.id}>
                        <h3>{story.caption || "Your story"}</h3>
                        <p>{story.views_count} views</p>
                        <details>
                          <summary>Viewers</summary>
                          <Result<{ viewers: { id: string; name: string }[] }>
                            path={"/statuses/" + story.id + "/views"}
                          >
                            {(data) =>
                              data.viewers.map((person) => (
                                <p key={person.id}>{person.name}</p>
                              ))
                            }
                          </Result>
                        </details>
                      </article>
                    ))
                  ) : (
                    <EmptyState icon="camera" title="No active stories">
                      <Link href="/business/create-story">Share a story</Link>
                    </EmptyState>
                  )
                }
              </Result>
            ) : section === "setup" ? (
              <>
                <h2>Set up your organisation</h2>
                <OrganisationForm />
              </>
            ) : section === "create-event" || section === "create-post" ? (
              <>
                <h2>Publish an event</h2>
                <PublishEvent />
              </>
            ) : section === "event" && id ? (
              <Result<EventRow> path={"/events/" + id}>
                {(e) => (
                  <>
                    <h2>Edit {e.title}</h2>
                    <PublishEvent event={e} />
                  </>
                )}
              </Result>
            ) : section === "create-story" ? (
              <>
                <h2>Publish a story</h2>
                <ActionForm
                  label="Publish story"
                  reset
                  success="Story published."
                  submit={(f) => {
                    const media = f.get("media") as File;
                    f.set(
                      "media_type",
                      media?.size
                        ? media.type.startsWith("video/")
                          ? "video"
                          : "image"
                        : "text",
                    );
                    if (!media?.size) f.delete("media");
                    return api("/statuses", "POST", f);
                  }}
                >
                  <Field
                    type="file"
                    accept="image/*,video/*"
                    name="media"
                    label="Photo or video (optional for a text story)"
                    required={false}
                  />
                  <Field name="caption" label="Caption" required={false} />
                </ActionForm>
              </>
            ) : section === "create" ? (
              <>
                <h2>Create</h2>
                <div className="tile-grid">
                  <ActionTile
                    href="/business/create-event"
                    icon="calendar"
                    title="Publish an event"
                    text="Add a date, venue and admission details."
                    photo="/media/concert.jpg"
                  />
                  <ActionTile
                    href="/business/create-story"
                    icon="camera"
                    title="Share a story"
                    text="Post a photo, video or text update."
                    photo="/media/community.jpg"
                  />
                </div>
              </>
            ) : section === "venue-designs" ? (
              <MyVenueDesigns />
            ) : section === "venue-builder" ? (
              <VenueDesignerStudio
                eventId={id && !id.startsWith("template-") ? id : undefined}
                templateId={id && id.startsWith("template-") ? id.slice("template-".length) : undefined}
              />
            ) : section === "venue-dashboard" && id ? (
              <OrganiserVenueDashboard eventId={id} />
            ) : section === "events" ? (
              <OrganiserEvents />
            ) : section === "organisation" ||
              section === "edit-organisation" ? (
              <Result<OrgList> path="/me/organisations">
                {(r) => (
                  <OrganisationForm
                    org={
                      r.items.find((o) => o.id === r.activeOrganisationId) ??
                      r.items[0]
                    }
                  />
                )}
              </Result>
            ) : section === "insights" ? (
              <Analytics />
            ) : (
              <>
                <Result<OrgList> path="/me/organisations">
                  {(r) =>
                    r.items.length ? (
                      <>
                        {r.items.map((o) => (
                          <div className="org-identity" key={o.id}>
                            <span className="identity-monogram">
                              {o.name?.[0] || "E"}
                            </span>
                            <div>
                              <h3>{o.name}</h3>
                              {o.location && (
                                <p className="event-meta">
                                  <Icon name="pin" size={15} />
                                  {o.location}
                                </p>
                              )}
                              {o.description && <p>{o.description}</p>}
                            </div>
                          </div>
                        ))}
                        <div className="tile-grid organiser-shortcuts">
                          <ActionTile
                            href="/business/create-event"
                            icon="calendar"
                            title="Publish an event"
                          />
                          <ActionTile
                            href="/business/venue-designs"
                            icon="grid"
                            title="My venue designs"
                          />
                          <ActionTile
                            href="/business/venue-builder"
                            icon="compass"
                            title="2D / 3D Venue Studio"
                          />
                          <ActionTile
                            href="/business/create-story"
                            icon="camera"
                            title="Share a story"
                          />
                          <ActionTile
                            href="/organiser/payments"
                            icon="wallet"
                            title="Payment history"
                          />
                          <ActionTile
                            href="/business/insights"
                            icon="chart"
                            title="Event analytics"
                          />
                        </div>
                        <Analytics />
                      </>
                    ) : (
                      <Result<{
                        application: {
                          name: string;
                          status: string;
                          rejectionReason?: string;
                        } | null;
                      }> path="/me/organiser-application">
                        {({ application: a }) =>
                          a ? (
                            <>
                              <p>
                                {a.name} · {a.status.replaceAll("_", " ")}
                              </p>
                              <p>{a.rejectionReason}</p>
                              <Links
                                items={
                                  a.status === "PENDING_PAYMENT"
                                    ? [
                                        [
                                          "Choose a plan",
                                          "/organiser/subscribe",
                                        ],
                                      ]
                                    : a.status === "APPROVED"
                                      ? [
                                          [
                                            "Set up organisation",
                                            "/organiser/setup",
                                          ],
                                        ]
                                      : a.status === "REJECTED"
                                        ? [
                                            [
                                              "Apply again",
                                              "/organiser/application",
                                            ],
                                          ]
                                        : []
                                }
                              />
                            </>
                          ) : (
                            <Link
                              className="web-cta"
                              href="/organiser/application"
                            >
                              Apply to become an organiser
                            </Link>
                          )
                        }
                      </Result>
                    )
                  }
                </Result>
              </>
            )}
          </section>
        </div>
      </Member>
    </div>
  );
}
