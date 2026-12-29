// The vote as it will be once the service has counted the choice: the former one gives its vote away.
export function withChoice(vote, former, airport) {
  if (former === airport) return vote;
  const change = { [former]: -1, [airport]: 1 };
  return {
    ...vote,
    options: vote.options.map((option) => ({
      ...option,
      votes: Math.max(0, option.votes + (change[option.airport] ?? 0)),
    })),
  };
}
