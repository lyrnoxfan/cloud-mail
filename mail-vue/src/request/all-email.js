import http from '@/axios/index.js';

export function allEmailList(params, signal) {
    return http.get('/allEmail/list', {params, signal, timeout: 30000})
}

export function allEmailDelete(emailIds) {
    return http.delete('/allEmail/delete?emailIds=' + emailIds)
}

export function allEmailBatchDelete(params) {
    return http.delete('/allEmail/batchDelete', {params: params} )
}

export function allEmailLatest(emailId) {
    return http.get('/allEmail/latest', {params: {emailId, full: 0}, noMsg: true, timeout: 35 * 1000})
}

export function allEmailRead(emailIds) {
    return http.put('/allEmail/read', {emailIds})
}
