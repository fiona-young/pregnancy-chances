/**
 * Shape of the NCHS first-births table (father's age by mother's age).
 * Age 17 stands for "17 or under"; a mother age of 50 stands for "50 or over".
 */
export interface NchsFirstBirths {
  source: string;
  year: number;
  /** Column ages: 17 (17 or under), 18..49, 50 (50 or over). */
  motherAges: number[];
  /** Row ages: 17 (17 or under), 18..86. Rows with a recorded father age only. */
  fatherAges: number[];
  /** counts[fatherIndex][motherIndex] */
  counts: number[][];
  /** Row totals as stated in the source file, used to check the counts. */
  statedRowTotals: number[];
  /** First births where the father's age was not recorded, by mother age column. */
  unrecordedFather: { total: number; byMotherAge: number[] };
}
