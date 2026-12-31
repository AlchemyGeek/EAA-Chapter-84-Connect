export interface ProfileInformation {
  renting?: boolean;
  email?: string | null;
  cell_phone?: string | null;
  home_phone?: string | null;
  ratings?: string | null;
  aircraft_owned?: string | null;
  aircraft_built?: string | null;
  aircraft_project?: string | null;
}

export function missingProfileSections(member: ProfileInformation, aviationVisible = true) {
  const filled = (value?: string | null) => !!value?.trim();
  return {
    contact: ![member.email, member.cell_phone, member.home_phone].some(filled),
    aviation: aviationVisible && !member.renting && ![member.ratings, member.aircraft_owned, member.aircraft_built, member.aircraft_project].some(filled),
  };
}

export function profileReminderDue(preference: { disabled: boolean; last_reminded_at: string | null } | null, now = Date.now()) {
  return !preference?.disabled && (!preference?.last_reminded_at || now - Date.parse(preference.last_reminded_at) >= 30 * 24 * 60 * 60 * 1000);
}

export function profileReminderMessage(missing: { contact: boolean; aviation: boolean }, memberKey: number, now = new Date()) {
  const index = (memberKey + Math.floor(now.getTime() / (30 * 86400000))) % 3;
  const messages = missing.contact && missing.aviation ? [
    ["Put a face to the plane", "Your Contact Information and Aviation & Aircraft are blank. Help chapter friends find and reach you—email is perfectly fine."],
    ["A little less mystery on the ramp", "Share a way to reach you and a little about your aviation interests. No phone number or aircraft ownership required."],
    ["Your profile is still taxiing", "A couple of details can connect you with fellow builders, pilots, and aviation fans. Let's give it a gentle push."],
  ] : missing.contact ? [
    ["Keep your radio tuned", "Share whichever contact method suits you so chapter friends can reach you. Email is perfectly fine; a phone number is optional."],
    ["Stay in the chapter loop", "Add an email or phone for fly-outs, hangar visits, and a friendly hello—your way."],
    ["Make the connection", "Help fellow members reach you. An email address is all it takes; no phone number required."],
  ] : [
    ["What's in your hangar?", "Share a rating, aircraft, build, or project so fellow members can find shared interests. No aircraft? No problem—this is optional."],
    ["Your aviation story has room for a few words", "A rating, past build, aircraft, or current project helps chapter friends find you. You don't need to fill every field."],
    ["Help your hangar neighbors find you", "Add a little to Aviation & Aircraft to connect with fellow pilots and builders. Still exploring? You're welcome to skip it."],
  ];
  return { title: messages[index][0], description: messages[index][1] };
}