import { handleRequest } from '../backend/server.mjs';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const path = url.searchParams.get('__ebfk_path');
  if (path !== null) {
    url.searchParams.delete('__ebfk_path');
    req.url = '/api/' + path + url.search;
  }
  return handleRequest(req, res);
}
