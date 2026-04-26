# AGENTS.md - 项目信息

## Git 配置

- **仓库地址**: https://gitee.com/carzy-zy/nuist-sgacl-front.git
- **私人令牌**: c5abf800428582a7a1962328591e6676
- **邮箱**: 77416109@qq.com

## Git 命令参考

```bash
# 克隆仓库
git clone https://carzy-zy:${TOKEN}@gitee.com/carzy-zy/nuist-sgacl-front.git

# 设置远程仓库
git remote set-url origin https://carzy-zy:${TOKEN}@gitee.com/carzy-zy/nuist-sgacl-front.git

# 提交
git add .
git commit -m "提交信息"
git push origin main
```

## 项目说明

- **项目名称**: nuist-sgacl-front (nuist-sgacl)
- **技术栈**: Electron + Vue 3 + TypeScript + Element Plus + Pinia + Vue Router
- **架构**: 多窗口支持（登录窗口 + 主窗口独立）

## 组件前缀

- 所有组件前缀由 `art-` 改为 `nuist-`
- 例如: `art-logo` -> `nuist-logo`, `art-sidebar-menu` -> `nuist-sidebar-menu`

## 菜单类型

- 只支持双列菜单（mixed menu），不需要单列菜单、水平菜单等

## 文档更新规则

**重要：每次提交代码后必须更新以下文档：**

1. **git_record.md** - 记录每次 Git 提交
   - 在表格顶部添加新记录
   - 格式：`| 日期 | 提交信息 | 说明 |`
   - 重要提交需在"提交详情"部分添加详细说明

2. **MIGRATION_PLAN.md** - 更新迁移进度
   - 完成任务后标记 `[x]`
   - 新增功能模块需添加新的 Phase
   - 更新"完成进度"表格

**工作流程：**

```
1. 完成代码修改
2. git commit 提交
3. 更新 git_record.md（添加提交记录）
4. 更新 MIGRATION_PLAN.md（标记完成/添加新任务）
5. git push 推送
```
