import api from './client';

export async function fetchClients(search = '') {
  const params = search.trim() ? { search: search.trim() } : undefined;
  const { data } = await api.get('/clients', { params });
  return data;
}

export async function createClient(payload) {
  const { data } = await api.post('/clients', payload);
  return data;
}

export async function fetchClientById(id) {
  const { data } = await api.get(`/clients/${id}`);
  return data;
}

export async function updateClient(id, payload) {
  const { data } = await api.put(`/clients/${id}`, payload);
  return data;
}

export async function renewClient(id, payload) {
  const { data } = await api.post(`/clients/${id}/renew`, payload);
  return data;
}

export async function deleteClient(id) {
  const { data } = await api.delete(`/clients/${id}`);
  return data;
}

export async function createEvent(clientId, payload) {
  const { data } = await api.post(`/clients/${clientId}/events`, payload);
  return data;
}

export async function bulkCreateEvents(clientId, events) {
  const { data } = await api.post(`/clients/${clientId}/events/bulk`, {
    events,
  });
  return data;
}

export async function updateEvent(eventId, payload) {
  const { data } = await api.put(`/events/${eventId}`, payload);
  return data;
}

export async function deleteEvent(eventId) {
  const { data } = await api.delete(`/events/${eventId}`);
  return data;
}

export async function fetchCampaigns(clientId) {
  const { data } = await api.get(`/clients/${clientId}/campaigns`);
  return data;
}

export async function createCampaign(clientId, payload) {
  const { data } = await api.post(`/clients/${clientId}/campaigns`, payload);
  return data;
}

export async function updateCampaign(campaignId, payload) {
  const { data } = await api.put(`/campaigns/${campaignId}`, payload);
  return data;
}

export async function deleteCampaign(campaignId) {
  const { data } = await api.delete(`/campaigns/${campaignId}`);
  return data;
}

export async function adminLogin(payload) {
  const { data } = await api.post('/admin/login', payload);
  return data;
}

export async function fetchAdminMe() {
  const { data } = await api.get('/admin/me');
  return data;
}

export async function updateAdminProfile(payload) {
  const { data } = await api.put('/admin/profile', payload);
  return data;
}

export async function fetchAdminEvents(params = {}) {
  const query = {};
  if (params.month) query.month = params.month;
  if (params.clientId) query.clientId = params.clientId;
  const { data } = await api.get('/admin/events', {
    params: Object.keys(query).length ? query : undefined,
  });
  return data;
}

export async function fetchAdminCampaigns(params = {}) {
  const query = {};
  if (params.clientId) query.clientId = params.clientId;
  const { data } = await api.get('/admin/campaigns', {
    params: Object.keys(query).length ? query : undefined,
  });
  return data;
}

export async function clientLogin(payload) {
  const { data } = await api.post('/client-auth/login', payload);
  return data;
}

export async function fetchClientPortal() {
  const { data } = await api.get('/client-auth/me');
  return data;
}

export async function updateClientPassword(payload) {
  const { data } = await api.put('/client-auth/password', payload);
  return data;
}
