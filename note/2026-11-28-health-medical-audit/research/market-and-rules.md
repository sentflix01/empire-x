# Health & Medical — market research and rules

Searched 28 Nov 2026 with a web search tool. This session could not open the pages, so each fact comes from
the search result text for the linked page. Claims that came only from a seller's own marketing are marked
*(vendor claim)*, and anything not confirmed is marked **unverified**. **None of this is legal advice;** the
owner should have a lawyer confirm the rules in §1.

## 1. Rules that shape what a health site may say and collect

| Rule | What it reportedly says | Effect on us | Source |
|---|---|---|---|
| **Ministry of Health Directive No. 1134/2026 on health-service advertising** | It bans clinical-outcome testimonials, "First Choice"-style slogans and claims to be better than other providers. It covers websites and social media. Anyone who publishes health advertising must make sure the content meets the directive and is accurate. Fines are reported at 20,000–50,000 Birr. Full text **unverified**. | Health businesses' sites must not show treatment-outcome reviews or superiority wording. As the publisher, the platform may carry duties of its own. | [The Reporter: Ministry bans patient testimonials](https://www.thereporterethiopia.com/50740/) |
| Advertisement Proclamation No. 759/2012 | Advertising must be truthful and not misleading. | Studio templates must not state facts on the owner's behalf (already our rule). | [LEAP/FAOLEX summary](https://leap.unep.org/en/countries/et/national-legislation/advertisement-proclamation-no-7592012) |
| Medicine promotion | Promotional material for medicines needs Food and Drug Authority approval before it runs. The article is undated. | Templates must not advertise named medicines with claims. | [The Reporter](https://www.thereporterethiopia.com/31136/) |
| **Personal Data Protection Proclamation No. 1321/2024** | In force since July 2024. Physical or mental health data is "sensitive personal data". Locally collected data must be stored in Ethiopia. | Booking must not collect health details unless consent, retention and storage are designed for it. Our compliance docs say we collect none. | [DLA Piper](https://www.dlapiperdataprotection.com/?c=ET&t=law), [Mondaq guide](https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide) |

## 2. What patients and members expect

| Fact | Source |
|---|---|
| Ethiopian clinics already take bookings through apps and Telegram: Liyana Care (licensed telemedicine, booking online or by phone), TENAWO (telemedicine and e-pharmacy, Telegram bot), Tena'Adam (2025, consultations and booking), Gebeya Jitume (clinic booking on Telegram) *(vendor claims)*. | [Shega: digital healthcare platforms](https://shega.co/news/digital-healthcare-platforms-in-ethiopia), [Liyana Care](https://apps.apple.com/us/app/liyana-care/id1572231448), [MIT Solve: TENAWO](https://solve.mit.edu/solutions/87521) |
| The Ministry of Health aims for full hospital digitalisation by 2030, including digital appointments to cut waiting. | [AllAfrica, Dec 2025](https://allafrica.com/stories/202512310515.html) |
| 68% of online bookings were made on a phone (Zocdoc 2025). About 80% of consumers want online self-scheduling (Experian). 62% still prefer the phone (Kyruus). | [TechTarget: Zocdoc report](https://www.techtarget.com/patientengagement/news/366636295/Zocdoc-Patients-valued-in-person-timely-access-to-care-in-2025), [TechTarget: digital experience](https://www.techtarget.com/patientengagement/news/366584384/Digital-Patient-Experience-Hinges-on-Online-Appointment-Scheduling) |
| **Reminders work.** In a systematic review of 28 studies, the pooled odds ratio for attendance with text reminders (randomised trials) was 1.62. A BMJ Open meta-analysis found electronic notifications improve attendance and reduce no-shows. | [J Med Syst 2016](https://link.springer.com/10.1007/s10916-016-0452-2), [BMJ Open 2016](https://bmjopen.bmj.com/content/6/10/e012116.full) |
| Zocdoc advises confirming at booking, then reminders 2 days and 1 day before *(vendor advice)*. | [Zocdoc](https://zocdoc.com/resources/blog/article/appointment-reminder-templates-that-reduce-no-shows-text-email) |
| **Gyms:** membership plans with clear prices, a class timetable, a free-trial button visible without scrolling, online class booking, and phone-first design *(vendor guides)*. | [Glofox](https://glofox.com/blog/how-to-create-a-great-gym-website-right-now), [Wodify](https://www.wodify.com/blog/5-important-gym-website-features-you-must-have) |
| **Labs:** a searchable test menu with a price and fasting note per test, home sample collection with a time slot, and online reports; accreditation is shown. | [Dr Lal PathLabs](https://lalpathlabs.com/book-a-test), [PharmEasy](https://pharmeasy.in/help/diagnostics-43000349472/how-do-i-book-a-diagnostic-test--43000219820), [Redcliffe Labs](https://redcliffelabs.com/gorakhpur/tests/thyroid-test) |
| **Clinics:** book a time online, show doctors and specialties, licence, hours and insurance or payment. The reference sites are Mayo Clinic, One Medical, Aspen Dental and Specsavers. | `note/template-reference-sites/README.md`; [Zocdoc self-scheduling](https://www.zocdoc.com/resources/blog/article/patient-self-scheduling/) |

## 3. Search data types (schema.org)

Dentist, DiagnosticLab, Hospital, MedicalClinic, Optician, Pharmacy, Physician and VeterinaryCare are
MedicalOrganization types. MedicalClinic is also a MedicalBusiness. HealthClub, DaySpa and EmergencyService
are LocalBusiness subtypes; their exact place in the hierarchy was not confirmed by search.
[Schema.org health types](https://bib.schema.org/docs/meddocs.html), [MedicalClinic class data](https://web.do.metacpan.org/dist/SemanticWeb-Schema/view/t/data/classes/SemanticWeb/Schema/MedicalClinic.json).

## 4. Practices to adopt, and where they come from

1. **Book a real time on the phone, as a guest.** From Zocdoc, Doctolib and the Ethiopian booking apps.
2. **A reminder before every appointment.** Supported by systematic reviews.
3. **No outcome testimonials or superiority claims** on health sites. From the Ministry of Health Directive 1134/2026.
4. **Collect no health details** in booking. From Proclamation 1321/2024 and our own compliance position.
5. **Industry starter content:** doctors and licence for clinics, plans and trial for gyms, test list for
   labs, an emergency number for ambulances. From the reference sites and vendor guides.
