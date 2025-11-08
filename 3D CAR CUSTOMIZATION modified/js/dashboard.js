import { supabase } from './supabase.js';

async function loadCustomizations() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) return (document.getElementById('customizations-list').innerHTML = '<p>Please login first.</p>');

  const { data, error } = await supabase
    .from('customizations')
    .select('*, cars(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw error;

  const list = document.getElementById('customizations-list');
  list.innerHTML = data.map(c =>
    `<div class="custom-item">
       <h4>${c.name}</h4>
       <p>Car: ${c.cars?.name}</p>
       <p>${new Date(c.created_at).toLocaleString()}</p>
     </div>`
  ).join('');
}

loadCustomizations();
