import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000/api",
  timeout: 15000,
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    console.error("API error:", err?.response?.data || err.message);
    return Promise.reject(err);
  }
);

export const getReviews = (params = {}) =>
  api.get("/reviews", { params }).then((r) => r.data);

export const getReview = (id) =>
  api.get(`/reviews/${id}`).then((r) => r.data);

export const getStats = () =>
  api.get("/stats").then((r) => r.data);

export const getHealth = () =>
  api.get("/health/services").then((r) => r.data);

export const triggerReview = (repo, prNumber, persona = "mentor") =>
  api
    .post(`/reviews/trigger?repo_full_name=${repo}&pr_number=${prNumber}&persona=${persona}`)
    .then((r) => r.data);

export const submitFeedback = (reviewId, vote, comment = "") =>
  api.post(`/reviews/${reviewId}/feedback`, { vote, comment }).then(r => r.data);

export const getFeedback = (reviewId) =>
  api.get(`/reviews/${reviewId}/feedback`).then(r => r.data);

export const getHelpfulness = () =>
  api.get("/helpfulness").then(r => r.data);

export const exportReviewsCSV = (repo = "", status = "") => {
  const params = new URLSearchParams();
  if (repo) params.append("repo", repo);
  if (status) params.append("status", status);
  const query = params.toString() ? `?${params.toString()}` : "";
  window.open(`http://localhost:8000/api/reviews/export/csv${query}`, "_blank");
};

export default api;