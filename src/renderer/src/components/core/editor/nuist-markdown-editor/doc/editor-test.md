# 编辑器功能完整测试文档

本文档用于测试 Markdown 编辑器的全部功能。包含标题、文本格式、代码块、列表、表格、图片、数学公式等所有特性。

---

## 一、标题等级

# H1 一级标题

## H2 二级标题

### H3 三级标题

#### H4 四级标题

##### H5 五级标题

###### H6 六级标题

---

## 二、文本格式

**加粗文字** 和 _斜体文字_ 以及 ~~删除线文字~~。

**加粗中包含 _斜体_ 的混合格式**。

~~删除线中也有 **加粗** 和 _斜体_。~~

普通文字 `内联代码` 混合在段落中。

这是一个[超链接](https://github.com)，可以在预览中点击。

这是一个 [带标题的链接](https://example.com '示例站点')。

---

## 三、引用

> 这是一级引用
>
> > 这是二级引用（嵌套引用）
>
> > > 这是三级引用
>
> 引用结束

> 引用中包含 **加粗** 和 `内联代码` 以及列表：
>
> - 引用内无序列表
> - 第二项
>
> 1. 引用内有序列表
> 2. 第二项

---

## 四、代码块

### JavaScript

```javascript
function fibonacci(n) {
  if (n <= 1) return n
  return fibonacci(n - 1) + fibonacci(n - 2)
}

// 生成前 10 个斐波那契数
const result = Array.from({ length: 10 }, (_, i) => fibonacci(i))
console.log('Fibonacci:', result)

// 箭头函数 + 数组方法
const doubled = result.map((x) => x * 2)
console.log('Doubled:', doubled)
```

### TypeScript

```typescript
interface User {
  id: number
  name: string
  email: string
  role: 'admin' | 'user'
}

async function fetchUser(id: number): Promise<User> {
  const response = await fetch(`/api/users/${id}`)
  if (!response.ok) {
    throw new Error(`Failed to fetch user: ${response.statusText}`)
  }
  return response.json()
}

// 泛型函数
function identity<T>(arg: T): T {
  return arg
}
```

### Python

```python
import asyncio
from typing import List, Optional


class DataProcessor:
    """数据处理基类"""

    def __init__(self, name: str):
        self.name = name
        self.data: List[dict] = []

    async def load_data(self, source: str) -> None:
        print(f"Loading data from {source}...")
        await asyncio.sleep(0.5)
        self.data = [{"id": 1, "value": "test"}]

    def transform(self) -> Optional[dict]:
        if not self.data:
            return None
        return {item["id"]: item["value"] for item in self.data}

async def main():
    processor = DataProcessor("测试")
    await processor.load_data("example")
    result = processor.transform()
    print(f"Result: {result}")

asyncio.run(main())
```

### Java

```java
import java.util.*;
import java.util.stream.*;

public class StreamExample {
    public static void main(String[] args) {
        List<String> items = Arrays.asList("apple", "banana", "cherry", "date");

        // Stream API 示例
        List<String> filtered = items.stream()
            .filter(s -> s.startsWith("a") || s.startsWith("b"))
            .map(String::toUpperCase)
            .sorted()
            .collect(Collectors.toList());

        System.out.println("Filtered: " + filtered);

        // 并行流
        int sum = IntStream.rangeClosed(1, 100)
            .parallel()
            .sum();
        System.out.println("Sum 1-100: " + sum);
    }
}
```

### HTML

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>示例页面</title>
    <style>
      .container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 20px;
      }
      .card {
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        padding: 16px;
      }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="card">
        <h1>Hello World</h1>
        <p>这是一个示例页面</p>
      </div>
    </div>
  </body>
</html>
```

### CSS

```css
/* Flexbox 布局示例 */
.page-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--default-box-color);
  backdrop-filter: blur(8px);
}

/* Grid 布局 */
.content-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
  padding: 24px;
}

/* 动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animated {
  animation: fadeIn 0.3s ease-out;
}
```

### Shell

```shell
#!/bin/bash

# 系统信息收集
echo "=== System Info ==="
uname -a
echo ""

echo "=== Disk Usage ==="
df -h | head -5
echo ""

echo "=== Memory ==="
free -h
echo ""

# 函数定义
function check_port() {
  local port=$1
  if lsof -i :$port > /dev/null 2>&1; then
    echo "Port $port is in use"
  else
    echo "Port $port is available"
  fi
}

check_port 8080
check_port 3000
```

### SQL

```sql
-- 用户表查询
SELECT
  u.id,
  u.username,
  u.email,
  COUNT(o.id) AS order_count,
  SUM(o.total_amount) AS total_spent
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
WHERE u.created_at >= '2024-01-01'
  AND u.status = 'active'
GROUP BY u.id, u.username, u.email
HAVING COUNT(o.id) > 5
ORDER BY total_spent DESC
LIMIT 10;

-- 插入数据
INSERT INTO products (name, price, category, stock)
VALUES
  ('无线鼠标', 89.00, '外设', 100),
  ('机械键盘', 299.00, '外设', 50),
  ('显示器', 1299.00, '显示', 30);
```

### JSON

```json
{
  "name": "NUIST SGACL",
  "version": "1.0.0",
  "description": "南京信息工程大学学术管理与协作平台",
  "modules": [
    {
      "name": "论文管理",
      "enabled": true,
      "features": ["upload", "review", "export"]
    },
    {
      "name": "下载管理",
      "enabled": true,
      "features": ["download", "progress", "history"]
    }
  ],
  "settings": {
    "theme": "dark",
    "language": "zh-CN",
    "notifications": true
  }
}
```

### YAML

```yaml
# Docker Compose 配置
version: '3.8'

services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - '3000:3000'
    environment:
      - NODE_ENV=production
      - API_URL=http://backend:8080
    depends_on:
      - backend

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - '8080:8080'
    environment:
      - DATABASE_URL=mysql://user:pass@db:3306/sgacl
    depends_on:
      - db

  db:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: rootpass
      MYSQL_DATABASE: sgacl
    volumes:
      - db_data:/var/lib/mysql

volumes:
  db_data:
```

### Go

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

// WorkerPool 协程池
type WorkerPool struct {
	workers int
	tasks   chan func()
	wg      sync.WaitGroup
}

func NewWorkerPool(n int) *WorkerPool {
	pool := &WorkerPool{
		workers: n,
		tasks:   make(chan func(), 100),
	}
	for i := 0; i < n; i++ {
		go pool.worker()
	}
	return pool
}

func (p *WorkerPool) worker() {
	for task := range p.tasks {
		task()
		p.wg.Done()
	}
}

func (p *WorkerPool) Submit(task func()) {
	p.wg.Add(1)
	p.tasks <- task
}

func (p *WorkerPool) Wait() {
	p.wg.Wait()
}

func main() {
	pool := NewWorkerPool(3)
	for i := 1; i <= 10; i++ {
		i := i
		pool.Submit(func() {
			fmt.Printf("Task %d running on worker\n", i)
			time.Sleep(100 * time.Millisecond)
		})
	}
	pool.Wait()
	fmt.Println("All tasks completed")
}
```

### Rust

```rust
use std::collections::HashMap;

#[derive(Debug, Clone)]
struct Record {
    id: u64,
    title: String,
    tags: Vec<String>,
}

impl Record {
    fn new(id: u64, title: &str) -> Self {
        Self {
            id,
            title: title.to_string(),
            tags: Vec::new(),
        }
    }

    fn add_tag(&mut self, tag: &str) {
        self.tags.push(tag.to_string());
    }
}

fn process_records(records: &[Record]) -> HashMap<String, Vec<u64>> {
    let mut tag_index: HashMap<String, Vec<u64>> = HashMap::new();
    for record in records {
        for tag in &record.tags {
            tag_index.entry(tag.clone())
                .or_default()
                .push(record.id);
        }
    }
    tag_index
}

fn main() {
    let mut records = vec![
        Record::new(1, "Getting Started"),
        Record::new(2, "Advanced Topics"),
    ];
    records[0].add_tag("beginner");
    records[0].add_tag("guide");
    records[1].add_tag("advanced");
    records[1].add_tag("guide");

    let index = process_records(&records);
    println!("{:?}", index);
}
```

### C++

```cpp
#include <iostream>
#include <vector>
#include <memory>
#include <optional>

template<typename T>
class TreeNode {
public:
    T value;
    std::vector<std::unique_ptr<TreeNode<T>>> children;

    explicit TreeNode(T val) : value(std::move(val)) {}

    TreeNode* add_child(T val) {
        auto child = std::make_unique<TreeNode<T>>(std::move(val));
        auto* ptr = child.get();
        children.push_back(std::move(child));
        return ptr;
    }

    void print(int depth = 0) const {
        for (int i = 0; i < depth; ++i) std::cout << "  ";
        std::cout << value << std::endl;
        for (const auto& child : children) {
            child->print(depth + 1);
        }
    }
};

auto main() -> int {
    auto root = TreeNode<std::string>("Root");
    auto* child1 = root.add_child("Child 1");
    child1->add_child("Grandchild 1.1");
    child1->add_child("Grandchild 1.2");
    root.add_child("Child 2");
    root.print();
    return 0;
}
```

---

## 五、列表

### 无序列表

- 苹果
- 香蕉
- 樱桃
  - 车厘子（嵌套）
  - 甜樱桃
- 榴莲

### 有序列表

1. 第一步：准备工作
2. 第二步：执行任务
3. 第三步：检查结果
4. 第四步：清理收尾

### 嵌套列表

1. 前端开发
   - HTML/CSS
     - 响应式布局
     - Flexbox
     - Grid
   - JavaScript
     - ES6+ 语法
     - Promise 与 async/await
   - 框架
     1. Vue.js
     2. React
     3. Angular
2. 后端开发
   - Python
     - FastAPI
     - Django
   - Java
     - Spring Boot
   - Go

### 任务列表

- [x] 完成项目初始化
- [x] 实现用户认证模块
- [ ] 开发笔记编辑器
  - [x] Monaco 编辑器集成
  - [ ] Markdown 预览优化
  - [ ] 图片上传功能
- [ ] 单元测试编写
- [ ] 性能优化

---

## 六、表格

### 基本表格

| 姓名 | 年龄 | 职位       | 部门   |
| ---- | ---- | ---------- | ------ |
| 张三 | 28   | 前端工程师 | 技术部 |
| 李四 | 32   | 后端工程师 | 技术部 |
| 王五 | 35   | 产品经理   | 产品部 |

### 对齐表格

| 左对齐     |  居中对齐  |     右对齐 |
| :--------- | :--------: | ---------: |
| 文本       |    文本    |       文本 |
| 长文本内容 | 长文本内容 | 长文本内容 |
| 123        |    456     |        789 |

### 复杂表格

| 项目       | 描述               |   状态    | 优先级 |  截止日期  |
| :--------- | :----------------- | :-------: | :----: | :--------: |
| 用户登录   | 实现 JWT 认证流程  |  ✅ 完成  |   P0   | 2024-01-15 |
| 笔记编辑器 | 集成 Monaco Editor | 🔄 开发中 |   P1   | 2024-02-01 |
| 文件上传   | 支持拖拽上传       | ⏳ 待开始 |   P2   | 2024-02-15 |
| 性能优化   | 虚拟列表与懒加载   | 📋 规划中 |   P3   | 2024-03-01 |

---

## 七、图片

![编辑器图片测试](https://img2.baidu.com/it/u=2879841577,1535729867&fm=253&fmt=auto&app=138&f=PNG?w=500&h=889)

![占位图片](https://picsum.photos/seed/test/800/400 '鼠标悬停查看标题')

---

## 八、数学公式

### 行内公式

爱因斯坦质能方程：$E = mc^2$

勾股定理：$a^2 + b^2 = c^2$

### 块级公式

$$
\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}
$$

$$
\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

$$
\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
$$

$$
\lim_{x \to 0} \frac{\sin x}{x} = 1
$$

$$
\begin{pmatrix}
a_{11} & a_{12} & \cdots & a_{1n} \\
a_{21} & a_{22} & \cdots & a_{2n} \\
\vdots & \vdots & \ddots & \vdots \\
a_{m1} & a_{m2} & \cdots & a_{mn}
\end{pmatrix}
$$

---

## 九、分割线

---

上面是一条水平分割线

---

这是另一条分割线（星号）

---

这是第三条分割线（下划线）

---

## 十、转义字符

特殊字符可以转义显示：

\*不会被解析为斜体\*

\_也不会被解析为强调\_

\`不会成为代码块\`

\# 不会成为标题

\[不会成为链接\]

---

## 十一、极端情况

### 超长文本（测试滚动同步）

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

这是一段测试中文长文本。南京信息工程大学学术管理与协作平台（NUIST SGACL）是一个面向高校师生的综合性学术管理平台。平台集成了论文管理、笔记编辑、文件下载、PDF 阅读等核心功能，旨在为师生提供一站式的学术工作流解决方案。平台采用 Electron + Vue 3 构建桌面端，Python FastAPI 构建后端服务，MySQL 作为数据存储，整体架构清晰、可扩展性强。

### 空内容

（此处应该没有任何内容）

### 纯符号

!@#$%^&\*()\_+-=[]{}|;':",./<>?~`

### 带空格的文本

这是一段 包含多个 连续空格 的文本 用于测试 空格显示

---

## 十二、混合排版

> ## 引用内的标题
>
> 引用内的 **加粗** 和 _斜体_ 和 `代码`
>
> ```javascript
> // 引用内的代码块
> console.log('hello from blockquote')
> ```
>
> - 引用内列表
> - 第二项

| 功能                        | 状态 | 备注 |
| :-------------------------- | :--: | :--- |
| **加粗**                    |  ✅  | 正常 |
| _斜体_                      |  ✅  | 正常 |
| `代码`                      |  ✅  | 正常 |
| ~~删除线~~                  |  ✅  | 正常 |
| [链接](https://example.com) |  ✅  | 正常 |
| 图片                        |  ✅  | 正常 |
| > 引用                      |  ✅  | 正常 |
| 列表                        |  ✅  | 正常 |
| 表格                        |  ✅  | 正常 |
| 代码块                      |  ✅  | 正常 |

测试结束，所有功能验证完毕 🎉
