"use client";
import Link from "next/link";
import { ActionTile, EmptyState, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Analytics } from "./analytics";
import { OrganiserEvents } from "./organiser-events";
import { api, upload } from "./api";
import { ActionForm, Field, Links, Member, Result } from "./ui";
import type { EventRow, List } from "./events";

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
function PublishEvent({ event }: { event?: EventRow }) {
  const [paid, setPaid] = useState(!!event?.is_paid);
  const router = useRouter();
  return (
    <ActionForm
      label={event ? "Save changes" : "Publish event"}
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
        router.push("/event/" + r.id);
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
            label="Price in RWF (optional)"
            type="number"
            required={false}
            defaultValue={event?.price_minor}
          />
          <Field
            name="booking_url"
            label="Ticket purchase URL"
            type="url"
            defaultValue={event?.booking_url}
          />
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
      : section === "event"
        ? "/business/events"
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
