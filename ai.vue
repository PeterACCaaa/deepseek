<template>
  <div class="ai-container">
    <div class="chat-container">
      <!-- 聊天记录区域 -->
      <div class="chat-messages" ref="messagesContainer">
        <div v-for="(message, index) in messages" :key="index" 
             :class="['message', message.type === 'user' ? 'user-message' : 'ai-message']">
          <div class="message-content">
            <div class="avatar">
              <el-avatar :size="40" :src="message.type === 'user' ? userAvatar : aiAvatar" />
            </div>
            <div class="text">{{ message.content }}</div>
          </div>
          <div class="time">{{ message.time }}</div>
        </div>
        <div class="chart-container">
  <el-card class="chart-card">
    <template #header>
      <div class="card-header">
        <span>订单趋势分析</span>
        <div class="header-actions">
          <el-button type="primary" @click="generateAIAnalysis">AI分析</el-button>
          <el-button type="success" @click="refreshData">刷新数据</el-button>
        </div>
      </div>
    </template>

    <div class="chart-wrapper" ref="chartRef"></div>

    <el-dialog
      v-model="aiAnalysisVisible"
      title="AI 分析报告"
      width="60%"
    >
      <div v-loading="aiLoading" class="ai-analysis">
        <div v-if="aiAnalysis" v-html="aiAnalysis"></div>
        <div v-else class="empty-text">暂无分析结果</div>
      </div>
    </el-dialog>
  </el-card>
</div>
      </div>

      <!-- 输入区域 -->
      <div class="input-area">
        <el-input
          v-model="userInput"
          type="textarea"
          :rows="3"
          placeholder="请输入您的问题，例如：推荐一个适合周末游的地方"
          @keyup.enter.ctrl="sendMessage"
          resize="none"
        />
        <div class="input-actions">
          <el-button type="primary" @click="sendMessage" :loading="loading">
            发送
            <el-icon class="el-icon--right"><Position /></el-icon>
          </el-button>
        </div>
      </div>
    </div>

    <!-- 快捷问题推荐 -->
    <div class="quick-questions">
      <h3>热门问题</h3>
      <div class="question-list">
        <el-tag
          v-for="(question, index) in quickQuestions"
          :key="index"
          class="question-tag"
          @click="selectQuestion(question)"
          effect="plain">
          {{ question }}
        </el-tag>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { Position } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'

interface Message {
  content: string
  type: 'user' | 'ai'
  time: string
}

const messages = ref<Message[]>([])
const userInput = ref('')
const loading = ref(false)
const messagesContainer = ref<HTMLElement | null>(null)
const userAvatar = ref('/src/image/user.jpg')
const aiAvatar = ref('/src/image/ai.jpg')
const chartRef = ref<HTMLElement | null>(null)
let chart: echarts.ECharts | null = null
const aiAnalysisVisible = ref(false)
const aiLoading = ref(false)
const aiAnalysis = ref('')

const quickQuestions = ref([
  '适合周末游的地方',
  '三亚旅游攻略',
  '北京三日游路线推荐',
  '适合情侣的旅游目的地',
  '带老人旅游注意事项'
])

// 发送消息
const sendMessage = async () => {
  if (!userInput.value.trim()) {
    ElMessage.warning('请输入您的问题')
    return
  }

  // 添加用户消息
  messages.value.push({
    content: userInput.value,
    type: 'user',
    time: new Date().toLocaleTimeString()
  })

  const userQuestion = userInput.value
  userInput.value = ''
  loading.value = true

  try {
    // 调用本地AI接口
    const response = await fetch(`http://localhost:3000/api/ai/ai?question=${encodeURIComponent(userQuestion)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    })
    // 这里使用fetch是因为它是原生JavaScript提供的现代网络请求API，语法简洁，支持Promise，适合异步处理。相比axios等库，fetch无需额外引入依赖，适合简单的GET/POST请求，且在大多数现代浏览器和Node环境下都能很好地支持。在本场景下，fetch可以方便地向本地AI接口发送请求并处理响应。

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json()
    console.log('AI响应数据:', data.result)
    
    if (data.code === 0 && data.result) {
      // 添加AI响应消息
      messages.value.push({
        content: data.result,
        type: 'ai',
        time: new Date().toLocaleTimeString()
      })
    } else {
      throw new Error(data.message || '获取响应失败')
    }
  } catch (error) {
    console.error('发送消息失败:', error)
    ElMessage.error('发送消息失败，请重试')
  } finally {
    loading.value = false
    // 滚动到底部
    await nextTick()
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  }
}

// 选择快捷问题
const selectQuestion = (question: string) => {
  userInput.value = question
  sendMessage()
}

// 获取订单数据
const fetchData = async () => {
  try {
    const response = await fetch('http://localhost:3000/api/products/monthly-stats')
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    const data = await response.json()
    if (data.code === 0) {
      renderChart(data.data)
    } else {
      ElMessage.error(data.message || '获取数据失败')
    }
  } catch (error) {
    console.error('获取数据失败:', error)
    ElMessage.error('获取数据失败')
  }
}

// 渲染图表
const renderChart = (data: any) => {
  if (!chartRef.value) return
  
  if (!chart) {
    chart = echarts.init(chartRef.value)
  }

  const option = {
    title: {
      text: '月度订单销售数量趋势'
    },
    tooltip: {
      trigger: 'axis',
      formatter: function (params: any[]) {
        let result = `${params[0].axisValue}<br/>`
        params.forEach(param => {
          const value = Math.round(param.value)
          result += `${param.marker}${param.seriesName}: ${value} 单<br/>`
        })
        return result
      }
    },
    legend: {
      data: data.products,
      type: 'scroll',
      bottom: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.months,
      axisLabel: {
        formatter: (value: string) => {
          return value.replace('-', '年') + '月'
        }
      }
    },
    yAxis: {
      type: 'value',
      name: '销售数量',
      minInterval: 1,
      axisLabel: {
        formatter: (value: number) => {
          return Math.round(value) + ' 件'
        }
      }
    },
    series: data.series.map((item: any) => ({
      name: item.name,
      type: 'line',
      data: item.data.map((value: number) => Math.round(value)),
      smooth: true,
      symbol: 'circle',
      symbolSize: 8,
      lineStyle: {
        width: 3
      },
      areaStyle: {
        opacity: 0.1
      },
      emphasis: {
        focus: 'series',
        itemStyle: {
          borderWidth: 3
        }
      }
    }))
  }

  chart.setOption(option)
}

// 生成AI分析
const generateAIAnalysis = async () => {
  aiLoading.value = true
  aiAnalysisVisible.value = true
  
  try {
    const response = await fetch('http://localhost:3000/api/ai/analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json()
    
    if (data.code === 0) {
      // 组合两个分析报告
      const combinedAnalysis = `
        <div class="analysis-section">
          <h3>AI智能分析报告</h3>
          <div class="analysis-content">${data.data.extractedData2}</div>
        </div>
        <div class="analysis-section">
          <h3>系统数据分析报告</h3>
          <div class="analysis-content">${data.data.analysis2}</div>
        </div>
      `
      aiAnalysis.value = combinedAnalysis
    } else {
      throw new Error(data.message)
    }
  } catch (error) {
    console.error('生成分析报告失败:', error)
    ElMessage.error('生成分析报告失败，请重试')
  } finally {
    aiLoading.value = false
  }
}

// 刷新数据
const refreshData = () => {
  fetchData()
}

// 监听窗口大小变化
const handleResize = () => {
  chart?.resize()
}

// 组件挂载时初始化
onMounted(() => {
  messages.value.push({
    content: '你好！我是你的管理助手，请问有什么可以帮你的吗？',
    type: 'ai',
    time: new Date().toLocaleTimeString()
  })
  
  fetchData()
  window.addEventListener('resize', handleResize)
})

// 组件卸载时清理

</script>

<style scoped lang="scss">
.chart-container {
padding: 20px;

.chart-card {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border: none;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    .header-actions {
      display: flex;
      gap: 10px;
    }
  }

  .chart-wrapper {
    height: 400px;
    width: 100%;
  }
}

.ai-analysis {
  min-height: 200px;
  padding: 20px;
  
  .empty-text {
    text-align: center;
    color: #909399;
    margin-top: 20px;
  }
}
}

.analysis-section {
margin-bottom: 30px;
padding: 20px;
background: #f8f9fa;
border-radius: 8px;
box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);

h3 {
  color: #409EFF;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 2px solid #e6e6e6;
}

.analysis-content {
  line-height: 1.6;
  color: #333;

  h4 {
    color: #606266;
    margin: 15px 0 10px;
  }

  ul {
    padding-left: 20px;
    margin: 10px 0;

    li {
      margin-bottom: 8px;
    }
  }
}
}

.ai-container {
display: flex;
height: 100vh;
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
padding: 24px;
gap: 20px;

.chat-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 20px;

    .message {
      max-width: 80%;

      &.user-message {
        align-self: flex-end;
      }

      &.ai-message {
        align-self: flex-start;
      }

      .message-content {
        display: flex;
        gap: 12px;
        align-items: flex-start;

        .text {
          padding: 12px 16px;
          border-radius: 12px;
          background: white;
          font-size: 14px;
          line-height: 1.5;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        .user-message & .text {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }
      }

      .time {
        font-size: 12px;
        color: #909399;
        margin-top: 4px;
        text-align: right;
      }
    }
  }

  .input-area {
    padding: 20px;
    border-top: 1px solid rgba(0, 0, 0, 0.1);
    background: white;

    .input-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 12px;

      .el-button {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border: none;
        color: white;
        padding: 0 24px;
        border-radius: 8px;
        transition: all 0.3s;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);

        &:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
        }

        &:disabled {
          background: #dcdfe6;
          cursor: not-allowed;
          transform: none;
          box-shadow: none;
        }
      }
    }
  }
}

.quick-questions {
  width: 300px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);

  h3 {
    margin: 0 0 16px;
    font-size: 16px;
    color: #333;
  }

  .question-list {
    display: flex;
    flex-direction: column;
    gap: 12px;

    .question-tag {
      cursor: pointer;
      transition: all 0.3s;
      background: white;
      border-color: #dcdfe6;
      color: #333;

      &:hover {
        transform: translateX(4px);
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
      }
    }
  }
}
}
</style>