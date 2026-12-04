/* The cohort to show beside a learner's name.
 *
 * A learner carries several tags: their provider's own tag (every
 * learner a provider sees has it), the title of each platform user
 * group they sit in (an intake, such as "Swift Learners (09/26)"),
 * and their actual cohort code ("CE13"). A provider reading a Cohort
 * column wants the code: the provider tag is the same on every row
 * and the intake group repeats down hundreds of them.
 *
 * So the label is the learner's tags without the provider's tag and
 * without group titles. A learner with nothing left keeps their group
 * titles, because an intake is still better than a blank. The cohort
 * FILTER is untouched by this: intake groups stay there as choices. */
export function cohortLabels(
  tags: string[],
  scopeTag: string | null,
  groupTitles: ReadonlySet<string>,
): string[] {
  const withoutProvider = tags.filter((tag) => tag !== scopeTag);
  const codes = withoutProvider.filter((tag) => !groupTitles.has(tag));
  return codes.length > 0 ? codes : withoutProvider;
}
