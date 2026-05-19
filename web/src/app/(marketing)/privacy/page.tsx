import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How VisualBuild handles your data — what we collect, what we don't, who we share it with, and how to delete it.",
};

// Update this when the policy changes.
const EFFECTIVE_DATE = "May 19, 2026";

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-10 text-xl font-semibold tracking-tight sm:text-2xl">
      {children}
    </h2>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 text-base leading-7 text-muted-foreground">{children}</p>
  );
}

function UL({ children }: { children: React.ReactNode }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-6 text-base leading-7 text-muted-foreground marker:text-brand">
      {children}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <main className="flex flex-1 flex-col">
      {/* ── Header ── */}
      <section className="px-6 pb-8 pt-16 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
            Legal
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Privacy policy
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Effective {EFFECTIVE_DATE}
          </p>
          <p className="mt-6 rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-6 text-foreground sm:p-5">
            Plain English: we collect the minimum we need to run the app —
            your contractor account, the house photos you upload, and the
            AI-generated images we make for you. We don&rsquo;t track you
            across the web, we don&rsquo;t sell your data, and you can ask us
            to delete everything any time by calling{" "}
            <Link
              href={CONTACT.phoneHref}
              className="font-semibold text-brand underline-offset-2 hover:underline"
            >
              {CONTACT.phoneDisplay}
            </Link>
            .
          </p>
        </div>
      </section>

      {/* ── Body ── */}
      <section className="px-6 pb-20 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <H2>1. Who this policy is from</H2>
          <P>
            VisualBuild (&ldquo;we,&rdquo; &ldquo;us,&rdquo; &ldquo;our&rdquo;)
            is a contractor tool that turns a house photo into a photoreal
            after image. This policy describes what data we collect, how we
            use it, who we share it with, and your rights. It applies to the
            VisualBuild iOS app and the visualbuild.app website.
          </P>

          <H2>2. What we collect</H2>
          <P>
            We only collect information necessary to operate the service.
          </P>
          <UL>
            <li>
              <strong>Account information.</strong> When an operator creates
              an account for you, we store your email, name, business name,
              and your role (owner or member). Passwords are managed by our
              auth provider, Supabase, and we never see them in plain text.
            </li>
            <li>
              <strong>House photos you upload.</strong> Each photo you upload
              or capture in-app is stored so we can generate variants from
              it. Original camera EXIF metadata (including GPS coordinates)
              is stripped before upload.
            </li>
            <li>
              <strong>AI-generated images.</strong> The before/after results
              we generate from your photos, along with the category, option,
              or custom prompt used to produce them.
            </li>
            <li>
              <strong>Projects and shares.</strong> The project names you
              type, the public share links you create, and the view counts on
              those share links.
            </li>
            <li>
              <strong>Address lookups.</strong> When you use Find by Address,
              the address text and selected place identifier are sent to
              Google to retrieve Street View imagery. We don&rsquo;t retain
              the search query after the lookup completes.
            </li>
            <li>
              <strong>Usage counters.</strong> A monthly count of how many
              generations your business has consumed, aggregated per
              team-member, used to enforce your monthly cap.
            </li>
            <li>
              <strong>Basic device + diagnostic info.</strong> Our hosting
              provider (Vercel) logs standard request metadata (IP address,
              user-agent, timestamp) for security and abuse prevention. These
              logs auto-expire on Vercel&rsquo;s retention schedule.
            </li>
          </UL>

          <H2>3. What we don&rsquo;t collect</H2>
          <UL>
            <li>
              No location data beyond what you explicitly type into Find by
              Address. Photo GPS is stripped before upload.
            </li>
            <li>
              No background tracking. The mobile app does not run in the
              background and does not access your location, contacts,
              calendar, microphone, or motion sensors.
            </li>
            <li>
              No advertising trackers, no analytics scripts that follow you
              across the web, no third-party ad networks.
            </li>
            <li>
              No biometric data. No financial information (we don&rsquo;t
              process payments in-app; billing is handled out of band).
            </li>
          </UL>

          <H2>4. How we use your data</H2>
          <P>Strictly to operate the service:</P>
          <UL>
            <li>To authenticate you and your team.</li>
            <li>
              To generate AI before/after images from the photos you upload
              and the materials or prompts you select.
            </li>
            <li>To deliver share links to recipients you choose.</li>
            <li>
              To enforce your monthly generation cap and show usage in the
              app.
            </li>
            <li>
              To respond when you contact us for support, account changes, or
              deletion requests.
            </li>
          </UL>

          <H2>5. Third parties we send data to</H2>
          <P>
            <strong>VisualBuild uses Google Gemini, operated by Google LLC,
            as a third-party AI service to generate your before/after
            images.</strong> When you tap Generate in the app, we send Gemini
            your uploaded house photo, an optional reference image, and a
            text prompt describing the desired change. Gemini returns the
            generated image. We do not include your name, email, location,
            or any account identifiers in that request, and the data is not
            used to train any third-party AI model beyond fulfilling your
            single request. Before your first generation, the app shows an
            in-product disclosure naming Google Gemini and requires your
            explicit consent to proceed.
          </P>
          <P>
            Beyond Gemini, we share data only with the service providers
            required to deliver the product. Each is bound by its own
            privacy and security commitments.
          </P>
          <UL>
            <li>
              <strong>Google AI Studio (Gemini)</strong> — the third-party AI
              service described above. Receives the house photo you upload,
              an optional reference image, and a text prompt, and returns
              the generated &ldquo;after&rdquo; image.
              {" "}<a className="underline" href="https://policies.google.com/privacy">policies.google.com/privacy</a>
            </li>
            <li>
              <strong>Supabase</strong> — authentication, storage for your
              photos, and our application database.
              {" "}<a className="underline" href="https://supabase.com/privacy">supabase.com/privacy</a>
            </li>
            <li>
              <strong>Google Maps Platform</strong> — receives the address
              text or place ID you submit in Find by Address, returns
              autocomplete suggestions and Street View imagery.
              {" "}<a className="underline" href="https://policies.google.com/privacy">policies.google.com/privacy</a>
            </li>
            <li>
              <strong>Vercel</strong> — hosts the web app and serves API
              requests. Standard request logs only.
              {" "}<a className="underline" href="https://vercel.com/legal/privacy-policy">vercel.com/legal/privacy-policy</a>
            </li>
            <li>
              <strong>Apple</strong> — distributes the iOS app via the App
              Store and handles crash reporting if you have it enabled in iOS
              settings.
            </li>
          </UL>
          <P>
            We do not sell, rent, or trade your data, and we don&rsquo;t use
            your photos or generated images to train any third-party AI model
            beyond the single API call that fulfils your request.
          </P>

          <H2>6. How long we keep it</H2>
          <UL>
            <li>
              Account, project, and generation data: kept until you (or the
              business owner) ask us to delete it.
            </li>
            <li>
              Public share links: active until you revoke them in the app.
              Revoking immediately removes public access; the underlying
              generation row stays in your project.
            </li>
            <li>
              Server request logs: Vercel&rsquo;s default retention (currently
              ~24 hours of detailed logs; aggregated metrics longer).
            </li>
            <li>
              Backups: our database is backed up on a rolling basis by
              Supabase. Deleted records are purged from active storage
              immediately and from backups within 30 days.
            </li>
          </UL>

          <H2>7. Your rights</H2>
          <P>
            You can request any of the following at any time by calling{" "}
            <Link href={CONTACT.phoneHref} className="font-semibold text-brand">
              {CONTACT.phoneDisplay}
            </Link>
            :
          </P>
          <UL>
            <li>
              <strong>Access</strong> — get a copy of your data.
            </li>
            <li>
              <strong>Correction</strong> — fix anything that&rsquo;s wrong
              (e.g. your name).
            </li>
            <li>
              <strong>Deletion</strong> — delete your account and every photo,
              generation, project, and share link tied to it. Honored within
              5 business days.
            </li>
            <li>
              <strong>Portability</strong> — receive your generated images
              and project metadata in a standard format.
            </li>
            <li>
              <strong>Opt out</strong> — remove yourself from a business
              account; if you&rsquo;re the only member, the business is
              deleted with you.
            </li>
          </UL>

          <H2>8. Security</H2>
          <P>
            We use industry-standard encryption in transit (TLS 1.2+) and at
            rest (handled by Supabase and Vercel). All authenticated API
            routes verify a per-session JSON Web Token. Photos are stored in
            access-controlled buckets with row-level security policies — only
            members of your business can read your business&rsquo;s photos.
          </P>
          <P>
            No system is perfectly secure. If you spot a vulnerability, please
            email us at the address below before disclosing publicly.
          </P>

          <H2>9. Children</H2>
          <P>
            VisualBuild is built for professional contractors. It is not
            directed to children under 13 and we do not knowingly collect
            data from anyone under 13. If you believe a child has provided us
            with personal information, contact us and we will delete it.
          </P>

          <H2>10. International users</H2>
          <P>
            Our servers operate in the United States. By using the service
            you consent to the transfer of your data to and processing in the
            United States. If you are in the EEA, UK, or another jurisdiction
            with cross-border data-transfer rules, the same deletion right in
            §7 applies and is your fastest remedy.
          </P>

          <H2>11. Changes to this policy</H2>
          <P>
            We may update this policy from time to time. The effective date
            at the top tells you when the current version was published.
            Material changes will be announced in-app and on this page at
            least 14 days before they take effect.
          </P>

          <H2>12. Contact</H2>
          <P>
            For privacy questions, deletion requests, or anything else
            related to your data:
          </P>
          <UL>
            <li>
              Phone:{" "}
              <Link
                href={CONTACT.phoneHref}
                className="font-semibold text-brand"
              >
                {CONTACT.phoneDisplay}
              </Link>{" "}
              ({CONTACT.hours})
            </li>
            <li>
              Or open the app, tap your profile menu, and use the &ldquo;Sign
              out&rdquo; &amp; contact information shown there.
            </li>
          </UL>
          <P>
            We typically respond within one business day.
          </P>
        </div>
      </section>
    </main>
  );
}
