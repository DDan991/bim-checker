import boto3
from botocore.client import Config
from config import Config as AppConfig

class StorageService:
    """文件存储服务（MinIO/S3）"""
    
    def __init__(self):
        self.client = boto3.client(
            's3',
            endpoint_url=f"http://{AppConfig.MINIO_ENDPOINT}",
            aws_access_key_id=AppConfig.MINIO_ACCESS_KEY,
            aws_secret_access_key=AppConfig.MINIO_SECRET_KEY,
            config=Config(signature_version='s3v4')
        )
        self.bucket_name = AppConfig.MINIO_BUCKET_NAME
        
        # 确保 bucket 存在
        self._ensure_bucket_exists()
    
    def _ensure_bucket_exists(self):
        """确保存储桶存在"""
        try:
            self.client.head_bucket(Bucket=self.bucket_name)
        except:
            self.client.create_bucket(Bucket=self.bucket_name)
    
    def upload_file(self, file_path: str, object_name: str) -> str:
        """
        上传文件到 MinIO
        
        Args:
            file_path: 本地文件路径
            object_name: 对象名称
            
        Returns:
            对象键
        """
        try:
            self.client.upload_file(file_path, self.bucket_name, object_name)
            return object_name
        except Exception as e:
            raise Exception(f"文件上传失败: {str(e)}")
    
    def download_file(self, object_name: str, file_path: str) -> str:
        """
        从 MinIO 下载文件
        
        Args:
            object_name: 对象名称
            file_path: 本地保存路径
            
        Returns:
            本地文件路径
        """
        try:
            self.client.download_file(self.bucket_name, object_name, file_path)
            return file_path
        except Exception as e:
            raise Exception(f"文件下载失败: {str(e)}")
    
    def delete_file(self, object_name: str):
        """
        删除文件
        
        Args:
            object_name: 对象名称
        """
        try:
            self.client.delete_object(Bucket=self.bucket_name, Key=object_name)
        except Exception as e:
            raise Exception(f"文件删除失败: {str(e)}")
    
    def get_file_url(self, object_name: str) -> str:
        """
        获取文件访问 URL
        
        Args:
            object_name: 对象名称
            
        Returns:
            文件 URL
        """
        try:
            url = self.client.generate_presigned_url(
                'get_object',
                Params={'Bucket': self.bucket_name, 'Key': object_name},
                ExpiresIn=3600
            )
            return url
        except Exception as e:
            raise Exception(f"获取文件 URL 失败: {str(e)}")
