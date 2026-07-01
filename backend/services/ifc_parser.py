import ifcopenshell
import ifcopenshell.geom as geom
import ifcopenshell.util.element as element_util

class IFCParser:
    """IFC 文件解析服务"""
    
    def parse_file(self, file_path: str) -> dict:
        """
        解析 IFC 文件，提取构件信息
        
        Args:
            file_path: IFC 文件路径
            
        Returns:
            包含构件信息的字典
        """
        try:
            ifc_file = ifcopenshell.open(file_path)
            elements = []
            
            # 提取墙体
            walls = ifc_file.by_type('IfcWall')
            for wall in walls:
                element_data = self._extract_element_properties(wall, ifc_file)
                if element_data:
                    elements.append(element_data)
            
            # 提取柱子
            columns = ifc_file.by_type('IfcColumn')
            for column in columns:
                element_data = self._extract_element_properties(column, ifc_file)
                if element_data:
                    elements.append(element_data)
            
            # 提取梁
            beams = ifc_file.by_type('IfcBeam')
            for beam in beams:
                element_data = self._extract_element_properties(beam, ifc_file)
                if element_data:
                    elements.append(element_data)
            
            # 提取板
            slabs = ifc_file.by_type('IfcSlab')
            for slab in slabs:
                element_data = self._extract_element_properties(slab, ifc_file)
                if element_data:
                    elements.append(element_data)
            
            return {
                "elements": elements,
                "total_count": len(elements)
            }
            
        except Exception as e:
            raise Exception(f"IFC 文件解析失败: {str(e)}")
    
    def _extract_element_properties(self, element, ifc_file) -> dict:
        """
        提取构件属性
        
        Args:
            element: IFC 构件对象
            ifc_file: IFC 文件对象
            
        Returns:
            构件属性字典
        """
        try:
            # 获取基本属性
            global_id = element.GlobalId
            element_type = element.is_a()
            name = element.Name if element.Name else ""
            
            # 获取 Pset 属性
            properties = {}
            
            # 尝试获取常见属性
            height = self._get_property(element, 'Height')
            width = self._get_property(element, 'Width')
            length = self._get_property(element, 'Length')
            
            if height:
                properties['height'] = height
            if width:
                properties['width'] = width
            if length:
                properties['length'] = length
            
            # 获取材质
            material = self._get_material(element)
            if material:
                properties['material'] = material
            
            # 获取耐火等级（如果有）
            fire_resistance = self._get_property(element, 'FireResistanceRating')
            if fire_resistance:
                properties['fire_resistance_rating'] = fire_resistance
            
            # 计算体积（如果有几何信息）
            try:
                shape = geom.create_shape(ifc_file, element)
                if shape.geometry:
                    volume = shape.geometry.volume
                    properties['volume'] = round(volume, 3)
            except:
                pass
            
            return {
                "global_id": global_id,
                "type": element_type,
                "name": str(name),
                "attributes": properties
            }
            
        except Exception as e:
            print(f"提取构件属性失败: {str(e)}")
            return None
    
    def _get_property(self, element, property_name: str):
        """
        获取构件的指定属性值
        
        Args:
            element: IFC 构件对象
            property_name: 属性名称
            
        Returns:
            属性值
        """
        try:
            prop = element.IsDefinedBy
            for definition in prop:
                if hasattr(definition, 'RelatingPropertyDefinition'):
                    prop_def = definition.RelatingPropertyDefinition
                    if hasattr(prop_def, 'HasProperties'):
                        for prop in prop_def.HasProperties:
                            if prop.Name == property_name:
                                if hasattr(prop, 'NominalValue'):
                                    return prop.NominalValue.wrappedValue
            return None
        except:
            return None
    
    def _get_material(self, element):
        """
        获取构件材质
        
        Args:
            element: IFC 构件对象
            
        Returns:
            材质名称
        """
        try:
            materials = element.HasAssociations
            for assoc in materials:
                if hasattr(assoc, 'RelatingMaterial'):
                    material = assoc.RelatingMaterial
                    if hasattr(material, 'Name'):
                        return str(material.Name)
            return None
        except:
            return None
