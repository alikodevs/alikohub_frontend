/**
 * Builds a single consolidated, print-ready WABON WAC 246-841A-440 submission packet
 * from live backend API payloads (no static or mock compliance values).
 */

export interface WabonPacketInput {
  programName?: string;
  courseTitle?: string;
  cohortName?: string;
  generatedAt?: string;
  dossier?: any;
  overview?: any;
  programProfile?: any;
  curriculum?: any;
  crosswalk?: any;
  faculty?: any[];
  facilities?: any[];
  documents?: any[];
}

const esc = (val: unknown): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderKeyValueRows = (obj: Record<string, unknown> | undefined | null): string => {
  if (!obj || typeof obj !== "object") {
    return '<tr><td colspan="2">No backend record returned.</td></tr>';
  }
  const entries = Object.entries(obj).filter(
    ([, v]) => v !== undefined && v !== null && typeof v !== "object",
  );
  if (entries.length === 0) {
    return '<tr><td colspan="2">No scalar fields available.</td></tr>';
  }
  return entries
    .map(
      ([k, v]) =>
        `<tr><th style="width:34%;text-align:left;padding:6px 10px;border-bottom:1px solid #e2e8f0;color:#334155;">${esc(k)}</th><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;">${esc(v)}</td></tr>`,
    )
    .join("");
};

export function buildWabonSubmissionPacketHtml(input: WabonPacketInput): string {
  const generated = input.generatedAt || new Date().toISOString();
  const programTitle =
    input.programName ||
    input.programProfile?.programName ||
    input.dossier?.program?.name ||
    input.courseTitle ||
    input.curriculum?.courseTitle ||
    "Nursing Assistant Training Program";
  const cohortLabel =
    input.cohortName ||
    input.dossier?.cohort?.name ||
    input.overview?.activeCohort?.name ||
    "Active Cohort";

  const crosswalkItems: any[] = input.crosswalk?.items || input.dossier?.crosswalk || [];
  const curriculumModules: any[] =
    input.curriculum?.modules || input.dossier?.curriculum?.modules || [];
  const facultyList: any[] = input.faculty || input.dossier?.faculty || [];
  const facilityList: any[] = input.facilities || input.dossier?.facilities || [];
  const docList: any[] =
    input.documents ||
    input.programProfile?.documents ||
    input.dossier?.documents ||
    [];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>WABON WAC 246-841A-440 Submission Packet — ${esc(programTitle)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #f8fafc; line-height: 1.5; }
    .wrap { max-width: 980px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 32px; }
    h1 { font-size: 22px; margin: 0 0 6px; color: #0f2a4a; }
    h2 { font-size: 16px; margin: 24px 0 10px; padding-bottom: 6px; border-bottom: 2px solid #0f2a4a; color: #0f2a4a; }
    p.meta { font-size: 12px; color: #475569; margin: 0 0 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .met { background: #dcfce7; color: #166534; }
    .open { background: #fef3c7; color: #92400e; }
    pre { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 11px; overflow-x: auto; white-space: pre-wrap; word-break: break-word; }
    @media print { body { background: #ffffff; padding: 0; } .wrap { border: none; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="no-print" style="margin-bottom:16px;text-align:right;">
      <button onclick="window.print()" style="background:#0f2a4a;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Print / Save as PDF</button>
    </div>
    <h1>WABON Online Classroom / Theory Delivery Submission Packet (WAC 246-841A-440)</h1>
    <p class="meta">Program: <strong>${esc(programTitle)}</strong> &middot; Cohort: <strong>${esc(cohortLabel)}</strong> &middot; Generated from live LMS backend: ${esc(generated)}</p>

    <h2>1. Program Profile &amp; Regulatory Summary</h2>
    <table>${renderKeyValueRows(input.programProfile || input.dossier?.program || input.overview)}</table>

    <h2>2. Curriculum Modules &amp; Hybrid Track Allocation</h2>
    <table>
      <thead><tr><th>Unit</th><th>Title</th><th>Track</th><th>Theory Hrs</th><th>Lab Hrs</th><th>Clinical Hrs</th></tr></thead>
      <tbody>
        ${
          curriculumModules.length > 0
            ? curriculumModules
                .map(
                  (m: any) =>
                    `<tr><td>${esc(m.unitNumber ?? m.order ?? "")}</td><td>${esc(m.title)}</td><td>${esc(m.track ?? "-")}</td><td>${esc(m.targetTheoryHours ?? m.theoryHours ?? 0)}</td><td>${esc(m.targetLabHours ?? m.labHours ?? 0)}</td><td>${esc(m.targetClinicalHours ?? m.clinicalHours ?? 0)}</td></tr>`,
                )
                .join("")
            : '<tr><td colspan="6">No curriculum modules returned by backend.</td></tr>'
        }
      </tbody>
    </table>

    <h2>3. Faculty Credentials &amp; Approved RN Supervision</h2>
    <table>
      <thead><tr><th>Instructor</th><th>Role</th><th>RN License</th><th>License Expiration</th><th>Status</th></tr></thead>
      <tbody>
        ${
          facultyList.length > 0
            ? facultyList
                .map(
                  (f: any) =>
                    `<tr><td>${esc(f.name || f.fullName || f.email)}</td><td>${esc(f.role || "RN Instructor")}</td><td>${esc(f.licenseNumber || f.rnLicenseNumber || "-")}</td><td>${esc(f.licenseExpiresAt || f.expiresAt || "-")}</td><td>${esc(f.status || f.verificationStatus || "-")}</td></tr>`,
                )
                .join("")
            : '<tr><td colspan="5">No faculty records returned by backend.</td></tr>'
        }
      </tbody>
    </table>

    <h2>4. Clinical &amp; Skills Lab Facilities</h2>
    <table>
      <thead><tr><th>Facility</th><th>Type</th><th>Address / City</th><th>Agreement Status</th></tr></thead>
      <tbody>
        ${
          facilityList.length > 0
            ? facilityList
                .map(
                  (fac: any) =>
                    `<tr><td>${esc(fac.name)}</td><td>${esc(fac.type || fac.facilityType || "-")}</td><td>${esc([fac.address, fac.city, fac.state].filter(Boolean).join(", ") || "-")}</td><td>${esc(fac.status || fac.agreementStatus || "-")}</td></tr>`,
                )
                .join("")
            : '<tr><td colspan="4">No facility records returned by backend.</td></tr>'
        }
      </tbody>
    </table>

    <h2>5. Uploaded Program Documents &amp; SOPs</h2>
    <table>
      <thead><tr><th>Title / Type</th><th>Category</th><th>URL / Reference</th><th>Uploaded</th></tr></thead>
      <tbody>
        ${
          docList.length > 0
            ? docList
                .map(
                  (d: any) =>
                    `<tr><td>${esc(d.title || d.name || d.documentType)}</td><td>${esc(d.category || d.documentType || "-")}</td><td>${esc(d.fileUrl || d.url || "-")}</td><td>${esc(d.createdAt || d.uploadedAt || "-")}</td></tr>`,
                )
                .join("")
            : '<tr><td colspan="4">No uploaded program documents returned by backend.</td></tr>'
        }
      </tbody>
    </table>

    <h2>6. WAC 246-841A-440 Requirements Crosswalk</h2>
    <table>
      <thead><tr><th>#</th><th>Requirement</th><th>Where Met</th><th>Evidence</th><th>Status</th></tr></thead>
      <tbody>
        ${
          crosswalkItems.length > 0
            ? crosswalkItems
                .map(
                  (c: any) =>
                    `<tr><td>${esc(c.id)}</td><td>${esc(c.requirement)}</td><td>${esc(c.whereMet)}</td><td>${esc(c.evidence)}</td><td><span class="badge ${c.status === "MET" ? "met" : "open"}">${esc(c.status)}</span></td></tr>`,
                )
                .join("")
            : '<tr><td colspan="5">No crosswalk items returned by backend.</td></tr>'
        }
      </tbody>
    </table>

    <h2>7. Raw Backend Compliance Dossier Snapshot</h2>
    <pre>${esc(JSON.stringify(input.dossier || {}, null, 2))}</pre>
  </div>
</body>
</html>`;
}

export function downloadWabonSubmissionPacket(
  input: WabonPacketInput,
  filename = "WABON_WAC_246_841A_440_Submission_Packet.html",
): void {
  const html = buildWabonSubmissionPacketHtml(input);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

