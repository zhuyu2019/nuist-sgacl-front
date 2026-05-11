# 编辑器功能完整测试文档

本文档用于测试 Markdown 编辑器的全部功能。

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

普通文字 `内联代码` 混合在段落中。

这是一个[超链接](https://github.com)，可以在预览中点击。

---

## 三、图片

本地图片测试：

![](/files/user/306430130694127618/file/1777532433-306430130694127618.png)

---

## 四、引用

> 这是一级引用
>
> > 这是二级引用（嵌套引用）
>
> > > 这是三级引用
>
> 引用结束

---

## 五、代码块

### JavaScript

```javascript
function fibonacci(n) {
  if (n <= 1) return n
  return fibonacci(n - 1) + fibonacci(n - 2)
}

const result = Array.from({ length: 10 }, (_, i) => fibonacci(i))
console.log('Fibonacci:', result)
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
  if (!response.ok) throw new Error(`Failed: ${response.statusText}`)
  return response.json()
}
```

### Python

```python
import asyncio
from typing import List, Optional

class DataProcessor:
    def __init__(self, name: str):
        self.name = name
        self.data: List[dict] = []

    async def load_data(self, source: str) -> None:
        print(f"Loading from {source}...")
        await asyncio.sleep(0.5)
        self.data = [{"id": 1, "value": "test"}]

async def main():
    processor = DataProcessor("测试")
    await processor.load_data("example")
    print(f"Data: {processor.data}")

asyncio.run(main())
```

### Java

```java
import java.util.*;
import java.util.stream.*;

public class StreamExample {
    public static void main(String[] args) {
        List<String> items = Arrays.asList("apple", "banana", "cherry");
        List<String> filtered = items.stream()
            .filter(s -> s.startsWith("a"))
            .map(String::toUpperCase)
            .sorted()
            .collect(Collectors.toList());
        System.out.println(filtered);
    }
}
```

### HTML

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>示例</title>
    <style>
      .card {
        border-radius: 8px;
        padding: 16px;
      }
    </style>
  </head>
  <body>
    <div class="card"><h1>Hello</h1></div>
  </body>
</html>
```

### CSS

```css
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.content {
  display: grid;
  gap: 16px;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
```

### Shell

```shell
#!/bin/bash
echo "=== System Info ==="
uname -a
df -h | head -3
free -h
```

### SQL

```sql
SELECT u.id, u.name, COUNT(o.id) AS order_count
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
WHERE u.status = 'active'
GROUP BY u.id
HAVING COUNT(o.id) > 5
ORDER BY order_count DESC;
```

### JSON

```json
{
  "name": "NUIST SGACL",
  "version": "1.0.0",
  "settings": {
    "theme": "dark",
    "language": "zh-CN"
  }
}
```

### YAML

```yaml
version: '3.8'
services:
  frontend:
    build: ./frontend
    ports:
      - '3000:3000'
  backend:
    build: ./backend
    ports:
      - '8080:8080'
```

---

## 六、列表

### 无序列表

- 苹果
- 香蕉
- 樱桃
  - 车厘子（嵌套）
- 榴莲

### 有序列表

1. 第一步：准备工作
2. 第二步：执行任务
3. 第三步：检查结果

### 嵌套列表

1. 前端开发
   - HTML/CSS
     - Flexbox
     - Grid
   - JavaScript
     - Promise
     - async/await
2. 后端开发
   - Python
     - FastAPI
   - Java
     - Spring Boot

### 任务列表

- [x] 完成项目初始化
- [x] 实现用户认证
- [ ] 开发笔记编辑器
  - [x] Monaco 编辑器集成
  - [ ] 图片上传功能
- [ ] 单元测试

---

## 七、表格

| 姓名 | 年龄 | 职位 |
| :--- | :--: | :--: |
| 张三 |  28  | 前端 |
| 李四 |  32  | 后端 |
| 王五 |  35  | 产品 |

| 项目     |   状态    | 优先级 |
| :------- | :-------: | :----: |
| 用户登录 |  ✅ 完成  |   P0   |
| 编辑器   | 🔄 开发中 |   P1   |
| 文件上传 | ⏳ 待开始 |   P2   |

---

## 八、数学公式

行内公式：$E = mc^2$, $a^2 + b^2 = c^2$

块级公式：

$$
\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}
$$

$$
\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

$$
\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
$$

---

## 九、分割线

---

---

---

---

## 十、混合排版

> ## 引用内标题
>
> **加粗** _斜体_ `代码`
>
> ```javascript
> console.log('hello')
> ```
>
> - 引用内列表

| 功能                        | 状态 |
| :-------------------------- | :--: |
| **加粗**                    |  ✅  |
| _斜体_                      |  ✅  |
| `代码`                      |  ✅  |
| ~~删除线~~                  |  ✅  |
| [链接](https://example.com) |  ✅  |
| 图片                        |  ✅  |
| 代码块                      |  ✅  |

测试结束 🎉
