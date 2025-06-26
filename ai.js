const express = require('express');
const router = express.Router();
const db = require('../config/db');
const axios = require('axios');
const { json } = require('body-parser');

// AI聊天接口
router.get('/ai', async (req, res) => {
  try {
    console.log('收到AI聊天请求');
    
    // 这里可以从query参数获取问题
    const question = req.query.question || '你好';
    
    console.log('用户问题:', question);

    let prompt = `请回答以下问题：${question}`;

    console.log('发送给AI的提示词:', prompt);

    const response = await axios.post('http://localhost:11434/api/generate', {
      "model": "deepseek-r1:14b",
      "prompt": prompt,
      "stream": false
    });

    console.log('AI原始响应:', response.data);
    console.log('AI生成的结果:', response.data.response);
    const data = response.data.response;
    const dataString = typeof data === 'string' ? data : JSON.stringify(data);

const startIndex = dataString.indexOf('</think>');

const extractedData=dataString.substring(startIndex+8);
console.log('截取的内容:', extractedData);
    // 返回处理后的响应
    res.json({
      code: 0,
      result: extractedData,
      message: '获取成功'
    });
  } catch (error) {
    console.error('AI聊天失败:', error);
    res.status(500).json({
      code: 500,
      message: 'AI聊天失败',
      error: error.message
    });
  }
});

// 生成订单趋势分析报告
router.post('/analysis', async (req, res) => {
  try {
    console.log('收到生成订单分析报告请求');
    
    // 获取月度统计数据
    const monthlyStats = await getMonthlyStats();
    
    let prompt = `请分析以下订单数据：${JSON.stringify(monthlyStats)}并给出后续发展建议。`;
    const response = await axios.post('http://localhost:11434/api/generate', {
      "model": "deepseek-r1:14b",
      "prompt": prompt,
      "stream": false
    });
    console.log('AI生成的分析报告:', response.data.response);
const data2 = response.data.response;

const data2String = typeof data2 === 'string' ? data2 : JSON.stringify(data2);

const startIndex = data2String.indexOf('</think>');

const extractedData2=data2String.substring(startIndex+8);
console.log('截取的内容:', extractedData2);


    // 获取第二组统计数据并生成报告
    const monthlyStats2 = await getMonthlyStats();
    const analysis2 = await generateAnalysisReport(monthlyStats2);

    // 合并两个分析结果并一次性返回
    res.json({
      code: 0,
      data: {
        extractedData2:extractedData2,
        analysis2: analysis2
      },
      message: '分析报告生成成功'
    });
  } catch (error) {
    console.error('生成订单分析报告失败:', error);
    res.status(500).json({
      code: 500,
      message: '生成订单分析报告失败',
      error: error.message
    });
  }
});

// 获取月度统计数据
async function getMonthlyStats() {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT 
        DATE_FORMAT(create_time, '%Y-%m') as month,
        product_name,
        CAST(SUM(quantity*price) AS SIGNED) as total_amount
      FROM products 
      GROUP BY DATE_FORMAT(create_time, '%Y-%m'), product_name
      ORDER BY month ASC, product_name
    `;

    db.query(sql, (err, results) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(results);
    });
  });
}

// 生成分析报告
async function generateAnalysisReport(stats) {
  // 分析数据
  const totalOrders = stats.reduce((sum, item) => sum + parseInt(item.total_amount), 0);
  const months = [...new Set(stats.map(item => item.month))];
  const products = [...new Set(stats.map(item => item.product_name))];
  
  // 计算每个产品的总销量
  const productStats = products.map(product => {
    const productData = stats.filter(item => item.product_name === product);
    const total = productData.reduce((sum, item) => sum + parseInt(item.total_amount), 0);
    return {
      name: product,
      total,
      percentage: ((total / totalOrders) * 100).toFixed(2)
    };
  });

  // 生成报告
  let report = '<h3>订单趋势分析报告</h3>';
  
  // 总体情况
  report += `<p>分析时间范围：${months[0]} 至 ${months[months.length - 1]}</p>`;
  report += `<p>总金额：${totalOrders} ￥</p>`;
  
  // 产品分析
  report += '<h4>产品销量分析</h4>';
  report += '<ul>';
  productStats.forEach(stat => {
    report += `<li>${stat.name}：${stat.total} ￥，占比 ${stat.percentage}%</li>`;
  });
  report += '</ul>';
  
  // 趋势分析
  report += '<h4>月度趋势分析</h4>';
  report += '<ul>';
  months.forEach(month => {
    const monthData = stats.filter(item => item.month === month);
    const monthTotal = monthData.reduce((sum, item) => sum + parseInt(item.total_amount), 0);
    report += `<li>${month}：${monthTotal} ￥</li>`;
  });
  report += '</ul>';

  return report;
}

module.exports = router; 