import type { SourceStatus } from '../model/types.ts';

export interface SourceEntry {
  id: number;
  citation: string;
  identifier: string;
  usedFor: string;
}

/** The bibliography shown on the sources page. Full detail and checks: docs/source-register.md. */
export const SOURCES: readonly SourceEntry[] = [
  { id: 1, citation: 'Hoyos et al. Euploid rates among oocyte donors: is there an optimal age for donation? J Assist Reprod Genet 2020;37(3):589-594.', identifier: 'doi:10.1007/s10815-020-01694-w', usedFor: 'Euploid rate at young ages (age shape of early loss)' },
  { id: 2, citation: 'Albero et al. The impact of (very) young donor age on euploid rates. Eur J Obstet Gynecol Reprod Biol 2024;297:59-64.', identifier: 'doi:10.1016/j.ejogrb.2024.03.030', usedFor: 'Euploid rate at young ages' },
  { id: 3, citation: 'Matorras et al. Influence of parental age on chromosomal abnormalities in PGT-A embryos. J Assist Reprod Genet 2025;42(6):1833-1844.', identifier: 'doi:10.1007/s10815-025-03462-0', usedFor: 'Euploid rate at older ages' },
  { id: 4, citation: 'Wesselink et al. Age and fecundability in a North American preconception cohort study. Am J Obstet Gynecol 2017;217(6):667.e1-e8.', identifier: 'doi:10.1016/j.ajog.2017.09.002', usedFor: 'Chance of a positive test per cycle, by age (PRESTO, ages 21 to 45)' },
  { id: 5, citation: 'Tiegs et al. A multicenter, prospective, blinded, nonselection study evaluating the predictive value of an aneuploid diagnosis. Fertil Steril 2021;115(3):627-637.', identifier: 'doi:10.1016/j.fertnstert.2020.07.052', usedFor: 'IVF comparison only (euploid embryos: 78.8% live birth given a positive hCG)' },
  { id: 6, citation: 'Jarvis. Early embryo mortality in natural human reproduction: what the data say. F1000Research 2016;5:2765.', identifier: 'PMID 28580126', usedFor: 'Natural cohorts that detected hCG earlier (31 to 36% loss)' },
  { id: 7, citation: 'Magnus et al. Role of maternal age and pregnancy history in risk of miscarriage: prospective register based study. BMJ 2019;364:l869.', identifier: 'doi:10.1136/bmj.l869', usedFor: 'Age gradient of miscarriage; chance of live birth after recognition' },
  { id: 8, citation: 'ACOG Practice Bulletin No. 200: Early Pregnancy Loss. Obstet Gynecol 2018;132(5):e197-e207.', identifier: 'doi:10.1097/AOG.0000000000002900 (summary)', usedFor: 'Background on pregnancy loss with age' },
  { id: 9, citation: 'Balayla et al. Effect of maternal age on the risk of stillbirth. Am J Perinatol 2011;28(8):643-650.', identifier: 'doi:10.1055/s-0031-1276739', usedFor: 'Stillbirth rises with maternal age' },
  { id: 10, citation: 'Reddy, Ko, Willinger. Maternal age and the risk of stillbirth throughout pregnancy in the United States. Am J Obstet Gynecol 2006;195(3):764-770.', identifier: 'doi:10.1016/j.ajog.2006.06.019', usedFor: 'Stillbirth by gestational age' },
  { id: 11, citation: 'Gordon et al. Risk factors for antepartum stillbirth and the influence of maternal age in New South Wales, Australia. BMC Pregnancy Childbirth 2013;13:12.', identifier: 'doi:10.1186/1471-2393-13-12', usedFor: 'Stillbirth by maternal age' },
  { id: 12, citation: 'National Center for Health Statistics. Natality public-use file, 2025. First births by father age and mother age.', identifier: 'ftp.cdc.gov Nat2025US.zip', usedFor: 'Shares of first births by parent ages (male questions)' },
  { id: 13, citation: 'Wesselink et al. A prospective study of periconceptional perceived stress and rate of miscarriage. Hum Reprod 2026;41(4):606-615.', identifier: 'doi:10.1093/humrep/deaf243', usedFor: 'About 20% of pregnancies in PRESTO end in miscarriage (level for a positive test)' },
  { id: 14, citation: 'Yland et al. Predictive models of miscarriage on the basis of data from a preconception cohort study. Fertil Steril 2024.', identifier: 'doi:10.1016/j.fertnstert.2024.04.007', usedFor: '20.4% miscarriage among 8,720 PRESTO pregnancies; mean age 30.2' },
  { id: 15, citation: 'Sundermann et al. Pregnancy test use and timing of pregnancy detection in a prospective cohort of pregnancy planners. Obstet Gynecol 2026;147:394-403.', identifier: 'doi:10.1097/AOG.0000000000006157', usedFor: '40.7% of PRESTO participants test more than 4 days before the expected period' },
  { id: 16, citation: 'Boxem et al. Age among women and men, time to pregnancy and risk of miscarriage. BMC Med 2025.', identifier: 'doi:10.1186/s12916-025-04462-8', usedFor: 'Cross-check of the age gradient of miscarriage' },
];

export const STATUS_ORDER: readonly SourceStatus[] = ['published', 'derived', 'extrapolated', 'assumption'];

export const MODEL_NOTES: readonly string[] = [
  'The model follows natural conception. The chance of a positive test each cycle comes from PRESTO, a North American cohort of couples planning a pregnancy.',
  'The chance of a live birth given a positive test uses PRESTO\'s overall miscarriage rate, with its age pattern taken from a Norwegian register study of 421,201 pregnancies.',
  'Stages from 6 weeks to term are working estimates. They place loss in time but do not change the earlier figures.',
  'PRESTO is a favourable group: couples planning a pregnancy with no history of infertility, and most are highly educated. The general population may do somewhat worse.',
  'Testing earlier than the day a period is due shows lower live-birth rates, because it detects very early losses.',
  'None of this is IVF. IVF success rates measure something different and should not be compared with these figures.',
];
