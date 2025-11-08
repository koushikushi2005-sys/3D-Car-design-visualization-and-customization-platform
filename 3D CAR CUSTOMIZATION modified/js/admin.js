import { supabase } from './supabase.js';

window.uploadCar = async function(file, metadata) {
  const path = `models/${Date.now()}_${file.name}`;
  const { error: e1 } = await supabase.storage.from('cars').upload(path, file);
  if (e1) throw e1;

  const { data: { publicUrl } } = supabase.storage.from('cars').getPublicUrl(path);

  const { data, error: e2 } = await supabase
    .from('cars')
    .insert({ ...metadata, model_url: publicUrl, created_by: JSON.parse(localStorage.getItem('user')).id })
    .select()
    .single();

  if (e2) throw e2;
  return data;
};

window.deleteCar = async function(id) {
  const { error } = await supabase.from('cars').delete().eq('id', id);
  if (error) throw error;
};

window.getCars = async function() {
  const { data, error } = await supabase.from('cars').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
};
