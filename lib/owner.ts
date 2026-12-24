// Every query is scoped to an owner. Until logins exist there is exactly one, so this is
// the single place to change when accounts are added.
export async function currentOwnerId(): Promise<string> {
  return "00000000-0000-4000-8000-000000000001";
}
