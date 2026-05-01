import request from '@/utils/http'

export function fetchGetTodoList(date: string) {
  return request.get<Api.TodoManage.TodoItem[]>({
    url: '/api/todo/list',
    params: { date_str: date }
  })
}

export function fetchGetMonthTodo(year: number, month: number) {
  return request.get<Api.TodoManage.TodoMonthItem[]>({
    url: '/api/todo/month',
    params: { year, month }
  })
}

export function fetchCreateTodo(params: { content: string; date: string }) {
  return request.post<Api.TodoManage.TodoItem>({
    url: '/api/todo/create',
    params
  })
}

export function fetchUpdateTodo(id: string, params: { content?: string; completed?: number }) {
  return request.put({
    url: `/api/todo/${id}`,
    params
  })
}

export function fetchDeleteTodo(id: string) {
  return request.del({
    url: `/api/todo/${id}`
  })
}
