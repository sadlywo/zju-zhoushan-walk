import { $ } from '../ui.js'
import { stories } from './gameRules.js'
import './selection.css'

export function labelCampus(campus) {
  const title = '浙江大学' + campus.name
  const english = campus.id.toUpperCase() + ' CAMPUS'
  document.body.dataset.branch = campus.id
  document.title = title + ' · 三维漫游'
  $('#world').setAttribute('aria-label', title + '三维场景')
  for (const selector of ['.brand h1', '.studioTitle b', '#loading h2']) $(selector).textContent = title
  $('.brand small').textContent = 'ZJU  /  ' + english
  $('.studioTitle small').textContent = english
  $('#loading small').textContent = 'ZJU · ' + english
  $('#fleetPanel p').textContent = '选车后按 E 上车，按 2 看驾驶舱。行驶车辆会临停 10 秒。'
  const activity = stories[campus.id].game
  for (const dt of document.querySelectorAll('#guide dt')) {
    const dd = dt.nextElementSibling
    if (['新增区域', '皮划艇', '启真湖垂钓', '惠民桥码头', '联机组队', '同学对战','体育场活动','码头竞速','图书馆与海创空间','台球与游泳','校园卡与考核','电瓶车与搭乘','校园服务','海上科考', '进出与登塔', '舟山生活手账', '湖畔合唱', '一楼乒乓球', '一楼健身房'].includes(dt.textContent)) {
      dt.remove()
      dd.remove()
    } else if (dt.textContent === '主车与车流') {
      dd.textContent = '按 M 打开「找车」，按车型选择停放的汽车或接管校内车流。按 E 上车，按 2 进入驾驶舱，按 1 回到跟随视角。'
    } else if (dt.textContent === '迎新向导') {
      dd.textContent = '靠近校门旁的红衣志愿者小潮，按 E 打开校区手记。'
    } else if (dt.textContent === '舟山委托') {
      dt.textContent = '校区手记'
      dd.textContent = '按 N 接取支线，跟随箭头到金圈内停稳，挑战「' + activity + '」。也可直接试玩。'
    }
  }
  $('#guide footer').textContent = '非官方校园漫游。楼高、配景、部分道路及室内为模拟，地图仅供游戏使用。'
}
