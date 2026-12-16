/**
 * O'quvchi shu guruhga to'laydigan oylik narx: individual narx berilgan bo'lsa
 * o'sha, aks holda guruh narxi. 0 ham haqiqiy narx (bepul o'qiydi).
 */
export function studentPrice(
  groupPrice: number | string,
  studentGroup?: { price?: number | null } | null,
): number {
  return Number(studentGroup?.price ?? groupPrice ?? 0);
}

/** Payment so'rovlaridagi student_group.price, `group` include qilingan bo'lsa. */
export const STUDENT_PRICE_SQL = `COALESCE((SELECT sg."price" FROM "student_group" sg WHERE sg."student_id" = "Payment"."student_id" AND sg."group_id" = "Payment"."group_id" LIMIT 1), CAST("group"."price" AS INTEGER))`;
