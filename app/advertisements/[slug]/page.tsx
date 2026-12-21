import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { advertisements } from "@/app/lib/advertisements";
import {
  AdvertisementPromoCode,
  AdvertisementShareButton,
} from "@/app/web/advertisement-copy";
import { Icon } from "@/app/web/icons";

export default async function AdvertisementPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const advertisement = advertisements.find((ad) => ad.slug === slug);
  if (!advertisement) notFound();

  return (
    <main className="advertisement-detail-page">
      <header className="advertisement-detail-header">
        <Link href="/">
          <Icon name="back" size={16} />
          Back to feed
        </Link>
        <span>{advertisement.badge}</span>
      </header>

      <div className="advertisement-detail-grid">
        <section className="advertisement-detail-main">
          <div className="advertisement-detail-hero">
            <Image
              src={advertisement.image}
              alt={advertisement.imageAlt}
              fill
              priority
              sizes="(max-width: 900px) 100vw, 58vw"
            />
            <span className="advertisement-sponsored-tag">Sponsored</span>
            <span className="advertisement-offer-tag">
              {advertisement.offer}
            </span>
            <div className="advertisement-seller-overlay">
              <span>{advertisement.seller[0]}</span>
              <div>
                <strong>{advertisement.seller}</strong>
                <small>{advertisement.sellerDescription}</small>
              </div>
            </div>
            <AdvertisementShareButton title={advertisement.heroTitle} />
          </div>

          <h1>{advertisement.heroTitle}</h1>
          <p className="advertisement-detail-description">
            {advertisement.heroDescription}
          </p>

          <div className="advertisement-facts">
            {advertisement.facts.map((fact) => (
              <article className="advertisement-fact" key={fact.title}>
                <Icon name={fact.icon} size={18} />
                <strong>{fact.title}</strong>
                {fact.promoCode && advertisement.promoCode ? (
                  <AdvertisementPromoCode code={advertisement.promoCode} />
                ) : (
                  <span>{fact.description}</span>
                )}
              </article>
            ))}
          </div>
        </section>

        <aside className="advertisement-booking-card">
          <header>
            <div>
              <h2>{advertisement.offerTitle}</h2>
              <p>{advertisement.offerDescription}</p>
            </div>
            {advertisement.promoCode && (
              <span className="advertisement-code-chip">
                {advertisement.promoCode}
              </span>
            )}
          </header>

          {advertisement.fields.length > 0 && (
            <div className="advertisement-booking-fields">
              {advertisement.fields.map((field) => (
                <div key={field.label}>
                  <span>{field.label}</span>
                  <strong>
                    {field.value}
                    {field.label === "Event destination" && (
                      <Icon name="chevron" size={16} />
                    )}
                  </strong>
                </div>
              ))}
            </div>
          )}

          <Link
            className="advertisement-booking-action"
            href={advertisement.detailHref}
          >
            {advertisement.detailAction}
          </Link>
          <p className="advertisement-fine-print">
            {advertisement.finePrint}
          </p>
        </aside>
      </div>
    </main>
  );
}
