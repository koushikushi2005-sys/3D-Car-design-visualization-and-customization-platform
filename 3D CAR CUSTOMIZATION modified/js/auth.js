import { supabase } from './supabase.js';

window.signup = async function(email, password, role='user', showroomName=null, brand=null) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;

  await new Promise(r => setTimeout(r, 1000));

  const { error: e } = await supabase.from('profiles').update({
    role, showroom_name: showroomName, brand
  }).eq('id', data.user.id);

  if (e) {
    await supabase.from('profiles').insert({
      id: data.user.id, role, showroom_name: showroomName, brand
    });
  }

  return data.user;
};

window.login = async function(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  localStorage.setItem('user', JSON.stringify(data.user));
  location.href = 'index.html';
};

window.logout = async function() {
  await supabase.auth.signOut();
  localStorage.removeItem('user');
  location.href = 'login.html';
};
