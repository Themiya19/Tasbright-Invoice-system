import api from './client';

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then(r => r.data),
  me: () => api.get('/auth/me').then(r => r.data),
};

export const invoiceApi = {
  list: (params = {}) => api.get('/invoices', { params }).then(r => r.data),
  get: (id) => api.get(`/invoices/${id}`).then(r => r.data),
  create: (data) => api.post('/invoices', data).then(r => r.data),
  update: (id, data) => api.put(`/invoices/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/invoices/${id}`).then(r => r.data),
};

export const paymentApi = {
  add: (data) => api.post('/payments', data).then(r => r.data),
  forInvoice: (invoiceId) => api.get(`/payments/invoice/${invoiceId}`).then(r => r.data),
  remove: (id) => api.delete(`/payments/${id}`).then(r => r.data),
};

export const clientApi = {
  list: (params = {}) => api.get('/clients', { params }).then(r => r.data),
  get: (id) => api.get(`/clients/${id}`).then(r => r.data),
  create: (data) => api.post('/clients', data).then(r => r.data),
  update: (id, data) => api.put(`/clients/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/clients/${id}`).then(r => r.data),
};

export const serviceApi = {
  list: () => api.get('/services').then(r => r.data),
  create: (data) => api.post('/services', data).then(r => r.data),
  update: (id, data) => api.put(`/services/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/services/${id}`).then(r => r.data),
};

export const quoteApi = {
  list: (params = {}) => api.get('/quotes', { params }).then(r => r.data),
  get: (id) => api.get(`/quotes/${id}`).then(r => r.data),
  create: (data) => api.post('/quotes', data).then(r => r.data),
  update: (id, data) => api.put(`/quotes/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/quotes/${id}`).then(r => r.data),
  convert: (id) => api.post(`/quotes/${id}/convert`).then(r => r.data),
};

export const expenseApi = {
  list: (params = {}) => api.get('/expenses', { params }).then(r => r.data),
  categories: () => api.get('/expenses/categories/all').then(r => r.data),
  create: (data) => api.post('/expenses', data).then(r => r.data),
  update: (id, data) => api.put(`/expenses/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/expenses/${id}`).then(r => r.data),
};

export const recurringApi = {
  list: () => api.get('/recurring').then(r => r.data),
  get: (id) => api.get(`/recurring/${id}`).then(r => r.data),
  create: (data) => api.post('/recurring', data).then(r => r.data),
  update: (id, data) => api.put(`/recurring/${id}`, data).then(r => r.data),
  remove: (id) => api.delete(`/recurring/${id}`).then(r => r.data),
};

export const reportsApi = {
  summary: () => api.get('/reports/summary').then(r => r.data),
  monthly: () => api.get('/reports/monthly').then(r => r.data),
  statusBreakdown: () => api.get('/reports/status-breakdown').then(r => r.data),
  topClients: () => api.get('/reports/top-clients').then(r => r.data),
  expenseBreakdown: () => api.get('/reports/expense-breakdown').then(r => r.data),
};

export const settingsApi = {
  get: () => api.get('/settings').then(r => r.data),
  update: (data) => api.put('/settings', data).then(r => r.data),
  changePassword: (data) => api.post('/settings/change-password', data).then(r => r.data),
};
