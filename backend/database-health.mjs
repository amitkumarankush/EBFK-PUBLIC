export function describeDatabaseFailure(error) {
  if (error?.status === 503 && error.message === 'MongoDB is not configured.') return 'configuration_missing';
  if (['MongoParseError','MongoInvalidArgumentError'].includes(error?.name)) return 'configuration_invalid';
  if (error?.code === 18 || /authentication failed|bad auth/i.test(error?.message ?? '')) return 'authentication_failed';
  if (error?.code === 13 || error?.codeName === 'Unauthorized') return 'permissions_denied';
  const networkCodes = new Set(['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','EAI_AGAIN']);
  if (networkCodes.has(error?.code) || networkCodes.has(error?.cause?.code) ||
    ['MongoServerSelectionError','MongoNetworkError','MongoNetworkTimeoutError'].includes(error?.name)) return 'connection_failed';
  return 'operation_failed';
}
