import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { profile, education, languages, projects } from "@/data/cv";
import type { TailoredCv } from "./cv-tailor";

/**
 * Tech-portfolio CV. Asymmetric two-column layout, mono section titles
 * with index prefix, full-width accent rule, deliberate whitespace.
 * Uses built-in fonts only (no network fetch at render time).
 */

const palette = {
  bg: "#fafaf9",
  ink: "#1c1917",
  inkSoft: "#3f3f46",
  inkMuted: "#78716c",
  inkFaint: "#a8a29e",
  accent: "#b45309", // amber-700
  accentSoft: "#fde68a",
  rule: "#d6d3d1",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 32,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: palette.ink,
    backgroundColor: palette.bg,
    lineHeight: 1.5,
  },

  // === Header ===
  header: { marginBottom: 14 },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerLeft: { flex: 1, paddingRight: 16 },
  identityMark: {
    fontFamily: "Courier-Bold",
    fontSize: 8,
    color: palette.accent,
    letterSpacing: 1,
    marginBottom: 6,
  },
  name: {
    fontFamily: "Helvetica-Bold",
    fontSize: 26,
    letterSpacing: -0.6,
    lineHeight: 1.05,
    marginBottom: 8,
  },
  headline: {
    fontFamily: "Helvetica",
    fontSize: 10.5,
    color: palette.inkSoft,
    lineHeight: 1.35,
  },
  contactCol: {
    alignItems: "flex-end",
    paddingTop: 4,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 2,
  },
  contactLabel: {
    fontFamily: "Courier",
    fontSize: 7,
    color: palette.inkFaint,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginRight: 6,
  },
  contactValue: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: palette.inkSoft,
  },

  // Accent rule
  accentRule: {
    height: 3,
    backgroundColor: palette.accent,
    marginTop: 14,
    marginBottom: 18,
  },

  // === Layout grid ===
  grid: { flexDirection: "row", gap: 22 },
  colMain: { flexBasis: "65%", flexGrow: 1 },
  colSide: { flexBasis: "35%" },

  // === Section ===
  section: { marginBottom: 16 },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 8,
  },
  sectionIndex: {
    fontFamily: "Courier-Bold",
    fontSize: 8.5,
    color: palette.accent,
    marginRight: 6,
    letterSpacing: 0.5,
  },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: palette.ink,
    textTransform: "uppercase",
    letterSpacing: 1.4,
  },
  sectionRule: {
    flex: 1,
    marginLeft: 8,
    height: 1,
    backgroundColor: palette.rule,
    transform: "translateY(-2px)",
  },

  // === Summary ===
  summary: {
    fontSize: 10,
    color: palette.ink,
    lineHeight: 1.6,
  },

  // === Experience ===
  expEntry: { marginBottom: 10 },
  expHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 1,
  },
  expRole: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    color: palette.ink,
    lineHeight: 1.25,
  },
  expPeriod: {
    fontFamily: "Courier",
    fontSize: 8.5,
    color: palette.inkMuted,
    letterSpacing: 0.3,
  },
  expCompanyRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 4,
  },
  expCompany: {
    fontFamily: "Courier-Bold",
    fontSize: 9,
    color: palette.accent,
    letterSpacing: 0.4,
  },
  expSep: {
    marginHorizontal: 5,
    fontSize: 9,
    color: palette.inkFaint,
  },
  expLocation: {
    fontFamily: "Courier",
    fontSize: 8.5,
    color: palette.inkMuted,
    letterSpacing: 0.3,
  },
  expBullet: {
    flexDirection: "row",
    marginTop: 2,
    paddingLeft: 2,
  },
  expBulletGlyph: {
    width: 9,
    fontSize: 11,
    color: palette.accent,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1.4,
  },
  expBulletText: {
    flex: 1,
    fontSize: 9.5,
    color: palette.inkSoft,
    lineHeight: 1.45,
  },

  // === Projects ===
  projectEntry: { marginBottom: 8 },
  projectTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: palette.ink,
    marginBottom: 2,
  },
  projectMeta: {
    fontFamily: "Courier",
    fontSize: 8,
    color: palette.inkMuted,
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  projectDesc: {
    fontSize: 9.5,
    color: palette.inkSoft,
    lineHeight: 1.5,
  },

  // === Skills ===
  skillGroup: { marginBottom: 7 },
  skillGroupLabel: {
    fontFamily: "Courier-Bold",
    fontSize: 7.5,
    color: palette.inkSoft,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  skillItems: {
    fontSize: 9.5,
    color: palette.ink,
    lineHeight: 1.55,
  },

  // === Education ===
  eduDegree: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: palette.ink,
    lineHeight: 1.3,
  },
  eduInst: {
    fontSize: 9,
    color: palette.inkSoft,
    marginTop: 1,
  },
  eduMeta: {
    fontFamily: "Courier",
    fontSize: 8,
    color: palette.inkMuted,
    letterSpacing: 0.3,
    marginTop: 2,
  },

  // === Languages ===
  langRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 2,
  },
  langName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
  },
  langProf: {
    fontFamily: "Courier",
    fontSize: 8,
    color: palette.inkMuted,
    textAlign: "right",
    maxWidth: "60%",
  },

  // === Footer ===
  footer: {
    position: "absolute",
    bottom: 18,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerMark: {
    fontFamily: "Courier",
    fontSize: 7,
    color: palette.inkFaint,
    letterSpacing: 0.8,
  },
});

function SectionTitle({ index, title }: { index: string; title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionIndex}>{index}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionRule} />
    </View>
  );
}

function CvDocument({ tailored }: { tailored: TailoredCv }) {
  const cleanUrl = (u: string) => u.replace(/^https?:\/\//, "");
  const matchedProjects = projects.filter((p) =>
    tailored.highlightedProjects.includes(p.title)
  );

  // Build contact lines as label/value pairs (skip empty values, e.g. phone when env unset)
  const contacts: Array<[string, string]> = (
    [
      ["MAIL", profile.email],
      ["TEL", profile.phone],
      ["IN", cleanUrl(profile.linkedin)],
      ["LOC", profile.location],
    ] satisfies Array<[string, string]>
  ).filter(([, value]) => value.trim().length > 0);

  // Section numbering, computed once
  let sectionIdx = 0;
  const nextIndex = () => {
    sectionIdx += 1;
    return String(sectionIdx).padStart(2, "0");
  };

  return (
    <Document
      title={`${profile.name} - CV`}
      author={profile.name}
      subject="CV freelance adapté"
    >
      <Page size="A4" style={styles.page} wrap>
        {/* === Header === */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.identityMark}>{`KE / ${new Date().getFullYear()}`}</Text>
              <Text style={styles.name}>{profile.name}</Text>
              <Text style={styles.headline}>{tailored.headline}</Text>
            </View>
            <View style={styles.contactCol}>
              {contacts.map(([label, value]) => (
                <View key={label} style={styles.contactRow}>
                  <Text style={styles.contactLabel}>{label}</Text>
                  <Text style={styles.contactValue}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.accentRule} />
        </View>

        {/* === Summary === */}
        <View style={styles.section}>
          <SectionTitle index={nextIndex()} title="Profil" />
          <Text style={styles.summary}>{tailored.summary}</Text>
        </View>

        {/* === Two-column body === */}
        <View style={styles.grid}>
          <View style={styles.colMain}>
            {/* Experience */}
            <View style={styles.section}>
              <SectionTitle index={nextIndex()} title="Expérience" />
              {tailored.experiences.map((e, i) => (
                <View key={i} style={styles.expEntry} wrap={false}>
                  <View style={styles.expHead}>
                    <Text style={styles.expRole}>{e.role}</Text>
                    <Text style={styles.expPeriod}>{e.period}</Text>
                  </View>
                  <View style={styles.expCompanyRow}>
                    <Text style={styles.expCompany}>{e.company}</Text>
                    {e.location ? (
                      <>
                        <Text style={styles.expSep}>·</Text>
                        <Text style={styles.expLocation}>{e.location}</Text>
                      </>
                    ) : null}
                  </View>
                  {e.bullets.map((b, j) => (
                    <View key={j} style={styles.expBullet}>
                      <Text style={styles.expBulletGlyph}>›</Text>
                      <Text style={styles.expBulletText}>{b}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>

            {/* Projects */}
            {matchedProjects.length > 0 && (
              <View style={styles.section}>
                <SectionTitle index={nextIndex()} title="Missions clés" />
                {matchedProjects.map((p, i) => (
                  <View key={i} style={styles.projectEntry} wrap={false}>
                    <Text style={styles.projectTitle}>{p.title}</Text>
                    <Text style={styles.projectMeta}>
                      {p.period} · {p.tags.join(" · ")}
                    </Text>
                    <Text style={styles.projectDesc}>{p.description}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Side column */}
          <View style={styles.colSide}>
            <View style={styles.section}>
              <SectionTitle index={nextIndex()} title="Stack" />
              {tailored.skillsByCategory.map((cat, i) => (
                <View key={i} style={styles.skillGroup}>
                  <Text style={styles.skillGroupLabel}>{cat.category}</Text>
                  <Text style={styles.skillItems}>{cat.skills.join(" · ")}</Text>
                </View>
              ))}
            </View>

            <View style={styles.section}>
              <SectionTitle index={nextIndex()} title="Formation" />
              <Text style={styles.eduDegree}>{education.degree}</Text>
              <Text style={styles.eduInst}>{education.institution}</Text>
              <Text style={styles.eduMeta}>
                {education.location} · {education.period}
              </Text>
            </View>

            <View style={styles.section}>
              <SectionTitle index={nextIndex()} title="Langues" />
              {languages.map((l, i) => (
                <View key={i} style={styles.langRow}>
                  <Text style={styles.langName}>{l.name}</Text>
                  <Text style={styles.langProf}>{l.proficiency}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* === Footer === */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerMark}>{`${profile.name.toUpperCase()} / CV ADAPTÉ`}</Text>
          <Text
            style={styles.footerMark}
            render={({ pageNumber, totalPages }) =>
              totalPages > 1 ? `${pageNumber} / ${totalPages}` : ""
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export async function renderCvPdf(tailored: TailoredCv): Promise<Buffer> {
  return renderToBuffer(<CvDocument tailored={tailored} />);
}
