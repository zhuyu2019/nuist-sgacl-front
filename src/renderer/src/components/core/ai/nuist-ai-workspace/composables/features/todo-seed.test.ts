import { describe, expect, it } from 'vitest'
import { buildSeedTodosFromPrompt } from './todo-seed'

describe('todo-seed', () => {
  it('能从顺序描述里提取 starter todo', () => {
    const todos = buildSeedTodosFromPrompt(
      '请分步骤修改 src/lib/copy.js：先抽出复制成功提示常量，再更新 buildCopyMessage 返回值，最后告诉我如何验证。'
    )

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '抽出复制成功提示常量:in_progress',
      '更新 buildCopyMessage 返回值:pending',
      '告诉我如何验证:pending'
    ])
  })

  it('能从 markdown 列表里生成两级 starter todo', () => {
    const todos = buildSeedTodosFromPrompt(`请按这个计划执行：
- 调整布局
  - 固定输入框
- 运行验证`)

    expect(todos).toMatchObject([
      { content: '调整布局', status: 'in_progress', level: 0 },
      { content: '固定输入框', status: 'pending', level: 1 },
      { content: '运行验证', status: 'pending', level: 0 }
    ])
  })

  it('不会给简单单步问题误种 todo', () => {
    expect(buildSeedTodosFromPrompt('这个函数是什么意思？')).toEqual([])
  })

  it('指定任务数量时不会把要求段落误解析成任务', () => {
    const todos = buildSeedTodosFromPrompt(`请测试文件编辑工具链路。建立 5 个任务，并严格按顺序执行：

1. 用 write_file 创建临时文件。
2. 用 read_file 读取并验证文件内容。
3. 用 edit_file 把 add 改成 multiply。
4. 用 delete_range 删除顶部注释或空行。
5. 用 delete_symbol 删除 multiply 函数。

要求：
- 每一步完成后必须先 complete_step，再 todo_write 推进任务。
- complete_step 的 files/diff 证据必须填写 paths。
- verification 证据必须填写真实执行过的命令或工具验证动作。
- 最后总结每个工具是否正常。`)

    expect(todos).toHaveLength(5)
    expect(todos.map((item) => item.content)).toEqual([
      '用 write_file 创建临时文件',
      '用 read_file 读取并验证文件内容',
      '用 edit_file 把 add 改成 multiply',
      '用 delete_range 删除顶部注释或空行',
      '用 delete_symbol 删除 multiply 函数'
    ])
  })
})
