// Landing page for each role. Canteen managers land on canteen
// management only — teacher work stays separate.
export const roleHome = (role) => (
  role === 'teacher' ? '/teacher' : role === 'canteen' ? '/canteen' : '/student'
);
