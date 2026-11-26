/** 消息类型。 */
export enum MessageType {
  /** 公告：userId 为空，面向全体会员。 */
  ANNOUNCEMENT = 'announcement',
  /** 通知：面向单个会员。 */
  NOTIFICATION = 'notification',
}
